import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { buildAcademicPdfBuffer } from './server/pdfGenerator.ts';
import { getUploadsDir, store } from './server/store.ts';
import type { StoredUser } from './server/store.ts';
import type {
  FeedbackCategory,
  MaterialType,
  QuizResultItem,
  StudyModule,
  UserRole,
} from './src/types.ts';

dotenv.config();

const PORT = 3000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const activeSessions = new Map<string, string>();

interface TokenPayload {
  uid: string;
  sid: string;
  exp: number;
}

function signToken(userId: string): string {
  const sid = crypto.randomUUID();
  activeSessions.set(sid, userId);
  const payload: TokenPayload = {
    uid: userId,
    sid,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function revokeUserSessions(userId: string): void {
  for (const [sid, uid] of activeSessions.entries()) {
    if (uid === userId) {
      activeSessions.delete(sid);
    }
  }
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.uid || !parsed.sid || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) {
      activeSessions.delete(parsed.sid);
      return null;
    }
    if (!activeSessions.has(parsed.sid)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
  authSessionId?: string;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticação necessária. Faça login para continuar.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sessão expirada ou inválida. Entre novamente.' });
    return;
  }
  const user = store.findUserById(payload.uid);
  if (!user) {
    res.status(401).json({ error: 'Usuário não encontrado.' });
    return;
  }
  req.authUser = user;
  req.authSessionId = payload.sid;
  next();
}

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidGmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return isValidEmail(normalized) && normalized.endsWith('@gmail.com');
}

function isSafeId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{3,80}$/.test(id);
}

function canManageAcademicContent(user: StoredUser): boolean {
  return user.role === 'Professor' || user.role === 'Administrador';
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Check whether a Professor approval code is already configured
  app.get('/api/auth/professor-code-status', (_req, res) => {
    const status = store.isProfessorCodeConfigured();
    res.json({ configured: status.configured });
  });

  // One-time bootstrap setup to define the Professor approval code (locks once set)
  app.post('/api/auth/professor-code/setup', (req, res) => {
    const { approvalCode } = req.body ?? {};
    if (typeof approvalCode !== 'string' || approvalCode.trim().length < 4 || approvalCode.trim().length > 64) {
      res.status(400).json({ error: 'O código de aprovação deve ter entre 4 e 64 caracteres.' });
      return;
    }
    const ok = store.claimProfessorCode(approvalCode);
    if (!ok) {
      res.status(409).json({
        error: 'O código de aprovação de Professor já foi definido anteriormente.',
      });
      return;
    }
    res.status(201).json({ ok: true, configured: true });
  });

  // Register new user with explicit role selection (Aluno or Professor)
  app.post('/api/auth/register', (req, res) => {
    const { name, email, password, role, approvalCode } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
      res.status(400).json({ error: 'Informe seu nome completo (2 a 80 caracteres).' });
      return;
    }
    if (typeof email !== 'string' || !isValidEmail(email.trim()) || email.trim().length > 120) {
      res.status(400).json({ error: 'Informe um endereço de e-mail válido.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'A senha deve ter entre 6 e 100 caracteres.' });
      return;
    }
    if (role !== 'Aluno' && role !== 'Professor') {
      res.status(400).json({ error: 'Selecione um perfil válido: Aluno ou Professor.' });
      return;
    }

    if (role === 'Professor') {
      const status = store.isProfessorCodeConfigured();
      if (!status.configured) {
        res.status(403).json({
          error: 'Defina primeiro o código de aprovação de Professor antes de cadastrar docentes.',
        });
        return;
      }
      if (typeof approvalCode !== 'string' || !store.verifyProfessorCode(approvalCode)) {
        res.status(403).json({
          error: 'Código de aprovação de Professor inválido. Solicite o código à coordenação.',
        });
        return;
      }
    }

    if (store.findUserByEmail(email)) {
      res.status(409).json({ error: 'Já existe uma conta cadastrada com este e-mail.' });
      return;
    }

    const user = store.createUser(name, email, password, role as UserRole);
    const token = signToken(user.id);
    res.status(201).json({
      token,
      user: store.toPublicUser(user),
    });
  });

  // Check whether an Administrator account and secrets are already configured
  app.get('/api/auth/admin-status', (_req, res) => {
    res.json({
      hasAdminAccount: store.hasAdminAccount(),
      secretsConfigured: store.hasAdminSecretsConfigured(),
    });
  });

  // One-time bootstrap setup to create the Administrator account with 5 factors
  app.post('/api/auth/admin/setup', (req, res) => {
    const { name, email, password, keyword, recognitionCode } = req.body ?? {};
    if (store.hasAdminAccount()) {
      res.status(409).json({
        error: 'A conta de Administrador já foi configurada. Utilize a aba de login do Administrador.',
      });
      return;
    }
    if (typeof name !== 'string' || name.trim().length < 3 || name.trim().length > 80) {
      res.status(400).json({ error: 'Informe o nome completo do administrador (3 a 80 caracteres).' });
      return;
    }
    if (typeof email !== 'string' || !isValidGmail(email) || email.trim().length > 120) {
      res.status(400).json({ error: 'Informe um endereço Gmail válido (@gmail.com).' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'A senha deve ter entre 6 e 100 caracteres.' });
      return;
    }
    if (typeof keyword !== 'string' || keyword.trim().length < 3 || keyword.trim().length > 64) {
      res.status(400).json({ error: 'A palavra-chave deve ter entre 3 e 64 caracteres.' });
      return;
    }
    if (
      typeof recognitionCode !== 'string' ||
      recognitionCode.trim().length < 3 ||
      recognitionCode.trim().length > 64
    ) {
      res.status(400).json({
        error: 'O código de reconhecimento deve ter entre 3 e 64 caracteres.',
      });
      return;
    }
    if (store.findUserByEmail(email)) {
      res.status(409).json({ error: 'Este Gmail já está vinculado a outra conta.' });
      return;
    }

    const adminUser = store.claimAdminSetup({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      keyword: keyword.trim(),
      recognitionCode: recognitionCode.trim(),
    });

    if (!adminUser) {
      res.status(403).json({
        error:
          'Palavra-chave ou código de reconhecimento não conferem com a configuração do servidor.',
      });
      return;
    }

    const token = signToken(adminUser.id);
    res.status(201).json({
      token,
      user: store.toPublicUser(adminUser),
    });
  });

  // 5-Factor Administrator Login (nome completo + gmail + senha + palavra-chave + código de reconhecimento)
  app.post('/api/auth/admin/login', (req, res) => {
    const { name, email, password, keyword, recognitionCode } = req.body ?? {};
    if (
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      typeof keyword !== 'string' ||
      typeof recognitionCode !== 'string'
    ) {
      res.status(400).json({
        error:
          'Preencha nome completo, Gmail, senha, palavra-chave e código de reconhecimento.',
      });
      return;
    }

    if (!isValidGmail(email)) {
      res.status(400).json({ error: 'Informe um endereço Gmail válido (@gmail.com).' });
      return;
    }

    const user = store.findUserByEmail(email);
    const nameMatches =
      user && user.name.trim().toLowerCase() === name.trim().toLowerCase();

    if (
      !user ||
      user.role !== 'Administrador' ||
      !nameMatches ||
      !store.verifyPassword(user, password) ||
      !store.verifyAdminSecrets(keyword, recognitionCode)
    ) {
      res.status(401).json({
        error:
          'Credenciais de administrador inválidas. Verifique nome completo, Gmail, senha, palavra-chave e código de reconhecimento.',
      });
      return;
    }

    const updated = store.updatePresence(user.id, 'Online', 'Painel de Administração') ?? user;
    const token = signToken(updated.id);
    res.json({
      token,
      user: store.toPublicUser(updated),
    });
  });

  // Login (Aluno & Professor)
  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'E-mail e senha são obrigatórios.' });
      return;
    }
    const user = store.findUserByEmail(email);
    if (!user || !store.verifyPassword(user, password)) {
      res.status(401).json({ error: 'E-mail ou senha incorretos.' });
      return;
    }
    if (user.role === 'Administrador') {
      res.status(403).json({
        error:
          'Contas de Administrador devem acessar pela aba Administrador informando todos os dados de verificação.',
      });
      return;
    }

    const updated = store.updatePresence(user.id, 'Online', 'Navegando em Visão Geral') ?? user;
    const token = signToken(updated.id);
    res.json({
      token,
      user: store.toPublicUser(updated),
    });
  });

  // Logout
  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authSessionId) {
      activeSessions.delete(req.authSessionId);
    }
    if (req.authUser) {
      store.updatePresence(req.authUser.id, 'Offline', 'Sessão encerrada');
    }
    res.json({ ok: true });
  });

  // Current user
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: store.toPublicUser(req.authUser!) });
  });

  // Update presence & activity (only Professors and Administrador receive community list)
  app.post('/api/presence', requireAuth, (req: AuthenticatedRequest, res) => {
    const { activity } = req.body ?? {};
    const safeActivity =
      typeof activity === 'string' && activity.trim().length > 0
        ? activity.trim().slice(0, 100)
        : undefined;
    const updated = store.updatePresence(req.authUser!.id, 'Online', safeActivity);
    const allowed = canManageAcademicContent(req.authUser!);
    res.json({
      user: updated ? store.toPublicUser(updated) : store.toPublicUser(req.authUser!),
      members: allowed ? store.getCommunityMembers() : [],
    });
  });

  // List community members (Professor & Administrador ONLY)
  app.get('/api/members', requireAuth, (req: AuthenticatedRequest, res) => {
    if (!canManageAcademicContent(req.authUser!)) {
      res.status(403).json({
        error: 'Acesso restrito ao corpo docente e administração.',
      });
      return;
    }
    res.json({ members: store.getCommunityMembers() });
  });

  // Admin Account Management: List all accounts (Administrador ONLY)
  app.get('/api/admin/users', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authUser!.role !== 'Administrador') {
      res.status(403).json({
        error: 'Acesso negado: área exclusiva do Administrador.',
      });
      return;
    }
    res.json({ users: store.getAllAccountsForAdmin() });
  });

  // Admin Account Management: Delete any other account (Administrador ONLY)
  app.delete('/api/admin/users/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const admin = req.authUser!;
    if (admin.role !== 'Administrador') {
      res.status(403).json({
        error: 'Acesso negado: apenas o Administrador pode excluir contas de usuários.',
      });
      return;
    }
    const targetId = req.params.id;
    if (!isSafeId(targetId)) {
      res.status(400).json({ error: 'Identificador de conta inválido.' });
      return;
    }
    if (targetId === admin.id) {
      res.status(400).json({ error: 'Você não pode excluir a sua própria conta ativa.' });
      return;
    }
    const targetUser = store.findUserById(targetId);
    if (!targetUser) {
      res.status(404).json({ error: 'Conta não encontrada.' });
      return;
    }
    store.deleteUserAccount(targetId);
    revokeUserSessions(targetId);
    store.updatePresence(admin.id, 'Online', `Excluiu conta de ${targetUser.name}`);
    res.json({ ok: true, users: store.getAllAccountsForAdmin() });
  });

  // Admin can remove any professor's formation
  app.delete(
    '/api/admin/professors/:profId/formations/:formationId',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const admin = req.authUser!;
      if (admin.role !== 'Administrador') {
        res.status(403).json({ error: 'Acesso exclusivo do Administrador.' });
        return;
      }
      const { profId, formationId } = req.params;
      if (!isSafeId(profId) || !isSafeId(formationId)) {
        res.status(400).json({ error: 'Identificador inválido.' });
        return;
      }
      const removed = store.deleteProfessorFormation(profId, formationId);
      if (!removed) {
        res.status(404).json({ error: 'Formação não encontrada.' });
        return;
      }
      res.json({ ok: true, professors: store.getProfessorProfiles() });
    }
  );

  // List professors and their academic formations (Aluno & Professor)
  app.get('/api/professors', requireAuth, (_req, res) => {
    res.json({ professors: store.getProfessorProfiles() });
  });

  // Add formation for logged-in Professor (requires registration password verification)
  app.post('/api/professors/formations', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role !== 'Professor') {
      res.status(403).json({
        error: 'Acesso negado: apenas professores podem cadastrar formações acadêmicas.',
      });
      return;
    }

    const { title, institution, year, details, password } = req.body ?? {};
    if (typeof password !== 'string' || !store.verifyPassword(user, password)) {
      res.status(403).json({
        error: 'Senha incorreta. Informe a mesma senha utilizada no seu cadastro para salvar sua formação.',
      });
      return;
    }
    if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 140) {
      res.status(400).json({ error: 'Informe o título da formação (2 a 140 caracteres).' });
      return;
    }
    if (typeof institution !== 'string' || institution.trim().length < 2 || institution.trim().length > 140) {
      res.status(400).json({ error: 'Informe a instituição de ensino (2 a 140 caracteres).' });
      return;
    }
    if (typeof year !== 'string' || year.trim().length < 2 || year.trim().length > 40) {
      res.status(400).json({ error: 'Informe o ano ou período de conclusão.' });
      return;
    }
    if (details !== undefined && (typeof details !== 'string' || details.trim().length > 400)) {
      res.status(400).json({ error: 'Os detalhes devem ter no máximo 400 caracteres.' });
      return;
    }

    const formation = store.addProfessorFormation(user.id, {
      title: title.trim(),
      institution: institution.trim(),
      year: year.trim(),
      details: typeof details === 'string' && details.trim() ? details.trim() : undefined,
    });
    if (!formation) {
      res.status(400).json({ error: 'Não foi possível registrar a formação.' });
      return;
    }

    store.updatePresence(user.id, 'Online', 'Atualizou formações acadêmicas');
    res.status(201).json({ formation, professors: store.getProfessorProfiles() });
  });

  // Delete own formation for logged-in Professor (requires registration password verification)
  app.delete('/api/professors/formations/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role !== 'Professor') {
      res.status(403).json({
        error: 'Acesso negado: apenas professores podem remover formações acadêmicas.',
      });
      return;
    }
    const id = req.params.id;
    if (!isSafeId(id)) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }
    const { password } = req.body ?? {};
    if (typeof password !== 'string' || !store.verifyPassword(user, password)) {
      res.status(403).json({
        error: 'Senha incorreta. Informe sua senha de cadastro para excluir esta formação.',
      });
      return;
    }

    const removed = store.deleteProfessorFormation(user.id, id);
    if (!removed) {
      res.status(404).json({ error: 'Formação não encontrada no seu perfil.' });
      return;
    }
    res.json({ ok: true, professors: store.getProfessorProfiles() });
  });

  // Daily 24-hour random Bible passage
  app.get('/api/daily-verse', requireAuth, (_req, res) => {
    res.json({ dailyVerse: store.getDailyVerse() });
  });

  // List study modules
  app.get('/api/modules', requireAuth, (_req, res) => {
    res.json({ modules: store.getModules() });
  });

  // Create a new study module (Professor & Administrador ONLY)
  app.post('/api/modules', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (!canManageAcademicContent(user)) {
      res.status(403).json({
        error: 'Acesso negado: apenas professores ou administradores podem adicionar módulos.',
      });
      return;
    }

    const { name } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 3 || name.trim().length > 80) {
      res.status(400).json({ error: 'Informe um nome de módulo entre 3 e 80 caracteres.' });
      return;
    }

    const created = store.createModule(name);
    if (!created) {
      res.status(409).json({ error: 'Já existe um módulo cadastrado com esse nome.' });
      return;
    }

    store.updatePresence(user.id, 'Online', `Adicionou o módulo ${created.name}`);
    res.status(201).json({ module: created, modules: store.getModules() });
  });

  // Rename an existing study module and cascade to materials/quiz questions (Professor & Administrador ONLY)
  app.put('/api/modules/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (!canManageAcademicContent(user)) {
      res.status(403).json({
        error: 'Acesso negado: apenas professores ou administradores podem editar módulos.',
      });
      return;
    }

    const id = req.params.id;
    if (!isSafeId(id)) {
      res.status(400).json({ error: 'Identificador de módulo inválido.' });
      return;
    }

    const { name } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 3 || name.trim().length > 80) {
      res.status(400).json({ error: 'Informe um nome de módulo entre 3 e 80 caracteres.' });
      return;
    }

    const result = store.renameModule(id, name);
    if (result === 'not_found') {
      res.status(404).json({ error: 'Módulo não encontrado.' });
      return;
    }
    if (result === 'duplicate') {
      res.status(409).json({ error: 'Já existe outro módulo com esse nome.' });
      return;
    }

    store.updatePresence(user.id, 'Online', `Renomeou módulo para ${result.module.name}`);
    res.json({
      oldName: result.oldName,
      module: result.module,
      modules: store.getModules(),
    });
  });

  // Delete an unused study module (Professor & Administrador ONLY)
  app.delete('/api/modules/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (!canManageAcademicContent(user)) {
      res.status(403).json({
        error: 'Acesso negado: apenas professores ou administradores podem remover módulos.',
      });
      return;
    }

    const id = req.params.id;
    if (!isSafeId(id)) {
      res.status(400).json({ error: 'Identificador de módulo inválido.' });
      return;
    }

    const result = store.deleteModule(id);
    if (result === 'not_found') {
      res.status(404).json({ error: 'Módulo não encontrado.' });
      return;
    }
    if (result === 'last_module') {
      res.status(400).json({ error: 'É necessário manter pelo menos um módulo de estudo ativo.' });
      return;
    }
    if (result === 'in_use') {
      res.status(400).json({
        error: 'Não é possível excluir este módulo porque existem materiais ou questões vinculados a ele.',
      });
      return;
    }

    store.updatePresence(user.id, 'Online', 'Removeu um módulo de estudo');
    res.json({ ok: true, modules: store.getModules() });
  });

  // List materials
  app.get('/api/materials', requireAuth, (_req, res) => {
    res.json({ materials: store.getMaterials() });
  });

  // Publish new material (Professor & Administrador ONLY)
  app.post('/api/materials', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (!canManageAcademicContent(user)) {
      res.status(403).json({
        error: 'Acesso negado: apenas professores ou administradores podem publicar conteúdos.',
      });
      return;
    }

    const { title, module, type, description, url, pdfBase64, durationOrPages } = req.body ?? {};

    if (typeof title !== 'string' || title.trim().length < 3 || title.trim().length > 140) {
      res.status(400).json({ error: 'Informe um título entre 3 e 140 caracteres.' });
      return;
    }
    if (typeof module !== 'string' || !store.hasModuleNamed(module)) {
      res.status(400).json({ error: 'Selecione um módulo de estudo válido.' });
      return;
    }
    if (type !== 'PDF' && type !== 'Videoaula' && type !== 'Link') {
      res.status(400).json({ error: 'Tipo inválido. Escolha PDF, Videoaula ou Link.' });
      return;
    }
    if (
      typeof description !== 'string' ||
      description.trim().length < 5 ||
      description.trim().length > 800
    ) {
      res.status(400).json({ error: 'Informe uma descrição entre 5 e 800 caracteres.' });
      return;
    }

    const materialId = `mat-${crypto.randomUUID()}`;
    let finalUrl = '';
    let hasUploadedPdf = false;

    if (type === 'PDF' && typeof pdfBase64 === 'string' && pdfBase64.trim().length > 0) {
      const cleaned = pdfBase64.replace(/^data:application\/pdf;base64,/, '').trim();
      const buffer = Buffer.from(cleaned, 'base64');
      if (buffer.length < 5 || buffer.length > 4 * 1024 * 1024) {
        res.status(400).json({ error: 'O arquivo PDF deve ter no máximo 4 MB.' });
        return;
      }
      if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
        res.status(400).json({ error: 'Arquivo inválido. Envie um documento PDF válido.' });
        return;
      }
      const uploadsDir = getUploadsDir();
      const targetPath = path.resolve(uploadsDir, `${materialId}.pdf`);
      if (!targetPath.startsWith(uploadsDir + path.sep)) {
        res.status(400).json({ error: 'Caminho de arquivo inválido.' });
        return;
      }
      fs.writeFileSync(targetPath, buffer);
      finalUrl = `/api/materials/${materialId}/pdf`;
      hasUploadedPdf = true;
    } else {
      if (typeof url !== 'string' || !isValidHttpUrl(url.trim()) || url.trim().length > 500) {
        res.status(400).json({
          error:
            type === 'PDF'
              ? 'Informe uma URL válida (https://...) ou envie um arquivo PDF.'
              : 'Informe uma URL válida iniciando com http:// ou https://.',
        });
        return;
      }
      finalUrl = url.trim();
    }

    const safeDuration =
      typeof durationOrPages === 'string' && durationOrPages.trim().length > 0
        ? durationOrPages.trim().slice(0, 50)
        : type === 'PDF'
          ? 'Documento PDF'
          : type === 'Videoaula'
            ? 'Videoaula gravada'
            : 'Link acadêmico';

    const created = store.createMaterial({
      id: materialId,
      title: title.trim(),
      module: module.trim() as StudyModule,
      type: type as MaterialType,
      description: description.trim(),
      url: finalUrl,
      hasUploadedPdf,
      durationOrPages: safeDuration,
      authorName: user.name,
      authorId: user.id,
    });

    store.updatePresence(user.id, 'Online', `Publicou conteúdo em ${module.trim()}`);

    res.status(201).json({ material: created });
  });

  // Serve built-in or uploaded PDF (authenticated users — Aluno or Professor)
  app.get('/api/materials/:id/pdf', requireAuth, (req, res) => {
    const id = req.params.id;
    if (!isSafeId(id)) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }

    const material = store.getMaterialById(id);
    if (!material) {
      res.status(404).json({ error: 'Material não encontrado.' });
      return;
    }

    const download = req.query.download === '1';
    const safeFilename =
      material.title
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .slice(0, 50) || 'material_basileia';

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `${download ? 'attachment' : 'inline'}; filename="${safeFilename}.pdf"`
    );

    if (material.hasUploadedPdf) {
      const uploadsDir = getUploadsDir();
      const targetPath = path.resolve(uploadsDir, `${id}.pdf`);
      if (!targetPath.startsWith(uploadsDir + path.sep) || !fs.existsSync(targetPath)) {
        res.status(404).json({ error: 'Arquivo PDF não encontrado.' });
        return;
      }
      res.sendFile(targetPath);
      return;
    }

    const buffer = buildAcademicPdfBuffer({
      title: material.title,
      module: material.module,
      authorName: material.authorName,
      description: material.description,
      createdAt: material.createdAt,
      pagesLabel: material.durationOrPages,
    });
    res.send(buffer);
  });

  // Delete material (Professor & Administrador ONLY)
  app.delete('/api/materials/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (!canManageAcademicContent(user)) {
      res.status(403).json({
        error: 'Acesso negado: apenas professores ou administradores podem excluir conteúdos.',
      });
      return;
    }
    const id = req.params.id;
    if (!isSafeId(id)) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }
    const removed = store.deleteMaterial(id);
    if (!removed) {
      res.status(404).json({ error: 'Material não encontrado.' });
      return;
    }
    if (removed.hasUploadedPdf) {
      const uploadsDir = getUploadsDir();
      const targetPath = path.resolve(uploadsDir, `${id}.pdf`);
      if (targetPath.startsWith(uploadsDir + path.sep) && fs.existsSync(targetPath)) {
        fs.unlinkSync(targetPath);
      }
    }
    res.json({ ok: true, id });
  });

  // Quiz questions + attempt history (+ admin questions & all student attempts for Professors & Administrador)
  app.get('/api/quiz', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const allowed = canManageAcademicContent(user);
    res.json({
      questions: store.getQuizQuestionsPublic(),
      attempts: store.getUserQuizAttempts(user.id),
      adminQuestions: allowed ? store.getQuizQuestionsAdmin() : undefined,
      allAttempts: allowed ? store.getAllQuizAttempts() : undefined,
    });
  });

  // Create quiz question (Professor & Administrador ONLY)
  app.post('/api/quiz/questions', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (!canManageAcademicContent(user)) {
      res.status(403).json({
        error: 'Acesso negado: apenas professores ou administradores podem criar questões de atividade.',
      });
      return;
    }

    const { module, question, options, correctIndex, explanation } = req.body ?? {};
    if (typeof module !== 'string' || !store.hasModuleNamed(module)) {
      res.status(400).json({ error: 'Selecione um módulo de estudo válido.' });
      return;
    }
    if (typeof question !== 'string' || question.trim().length < 5 || question.trim().length > 400) {
      res.status(400).json({ error: 'O enunciado deve ter entre 5 e 400 caracteres.' });
      return;
    }
    if (
      !Array.isArray(options) ||
      options.length !== 4 ||
      options.some((o) => typeof o !== 'string' || o.trim().length < 1 || o.trim().length > 250)
    ) {
      res.status(400).json({ error: 'Informe exatamente 4 alternativas válidas.' });
      return;
    }
    if (typeof correctIndex !== 'number' || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
      res.status(400).json({ error: 'Selecione qual alternativa é a correta (A, B, C ou D).' });
      return;
    }
    if (typeof explanation !== 'string' || explanation.trim().length < 3 || explanation.trim().length > 500) {
      res.status(400).json({ error: 'Informe o comentário teológico da questão (3 a 500 caracteres).' });
      return;
    }

    const created = store.createQuizQuestion({
      module: module.trim() as StudyModule,
      question: question.trim(),
      options: options.map((o: string) => o.trim()),
      correctIndex,
      explanation: explanation.trim(),
    });
    store.updatePresence(user.id, 'Online', 'Criou nova questão de atividade');
    res.status(201).json({ question: created });
  });

  // Update quiz question (Professor & Administrador ONLY)
  app.put('/api/quiz/questions/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (!canManageAcademicContent(user)) {
      res.status(403).json({
        error: 'Acesso negado: apenas professores ou administradores podem alterar questões de atividade.',
      });
      return;
    }
    const id = req.params.id;
    if (!isSafeId(id)) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }

    const { module, question, options, correctIndex, explanation } = req.body ?? {};
    if (typeof module !== 'string' || !store.hasModuleNamed(module)) {
      res.status(400).json({ error: 'Selecione um módulo de estudo válido.' });
      return;
    }
    if (typeof question !== 'string' || question.trim().length < 5 || question.trim().length > 400) {
      res.status(400).json({ error: 'O enunciado deve ter entre 5 e 400 caracteres.' });
      return;
    }
    if (
      !Array.isArray(options) ||
      options.length !== 4 ||
      options.some((o) => typeof o !== 'string' || o.trim().length < 1 || o.trim().length > 250)
    ) {
      res.status(400).json({ error: 'Informe exatamente 4 alternativas válidas.' });
      return;
    }
    if (typeof correctIndex !== 'number' || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
      res.status(400).json({ error: 'Selecione qual alternativa é a correta (A, B, C ou D).' });
      return;
    }
    if (typeof explanation !== 'string' || explanation.trim().length < 3 || explanation.trim().length > 500) {
      res.status(400).json({ error: 'Informe o comentário teológico da questão (3 a 500 caracteres).' });
      return;
    }

    const updated = store.updateQuizQuestion(id, {
      module: module.trim() as StudyModule,
      question: question.trim(),
      options: options.map((o: string) => o.trim()),
      correctIndex,
      explanation: explanation.trim(),
    });
    if (!updated) {
      res.status(404).json({ error: 'Questão não encontrada.' });
      return;
    }
    store.updatePresence(user.id, 'Online', 'Atualizou questão de atividade');
    res.json({ question: updated });
  });

  // Delete quiz question (Professor & Administrador ONLY)
  app.delete('/api/quiz/questions/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (!canManageAcademicContent(user)) {
      res.status(403).json({
        error: 'Acesso negado: apenas professores ou administradores podem apagar questões de atividade.',
      });
      return;
    }
    const id = req.params.id;
    if (!isSafeId(id)) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }
    const removed = store.deleteQuizQuestion(id);
    if (!removed) {
      res.status(404).json({ error: 'Questão não encontrada.' });
      return;
    }
    store.updatePresence(user.id, 'Online', 'Removeu questão de atividade');
    res.json({ ok: true, id });
  });

  // Submit quiz answers and compute authoritative score
  app.post('/api/quiz/submit', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const { answers, elapsedSeconds } = req.body ?? {};
    const questions = store.getQuizQuestionsInternal();

    if (questions.length === 0) {
      res.status(400).json({ error: 'Não há questões cadastradas no momento.' });
      return;
    }

    if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
      res.status(400).json({ error: 'Formato de respostas inválido.' });
      return;
    }

    const safeElapsed =
      typeof elapsedSeconds === 'number' && Number.isFinite(elapsedSeconds) && elapsedSeconds >= 0
        ? Math.min(Math.round(elapsedSeconds), 86400)
        : 0;

    let score = 0;
    const results: QuizResultItem[] = questions.map((q) => {
      const rawAnswer = (answers as Record<string, unknown>)[q.id];
      const selectedIndex =
        typeof rawAnswer === 'number' && Number.isInteger(rawAnswer) ? rawAnswer : -1;
      const isCorrect = selectedIndex === q.correctIndex;
      if (isCorrect) score += 1;
      return {
        questionId: q.id,
        question: q.question,
        module: q.module,
        options: q.options,
        selectedIndex,
        correctIndex: q.correctIndex,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const total = questions.length;
    const wrongCount = total - score;
    const percentage = total > 0 ? Math.round((score / total) * 100) : 0;

    const attempt = {
      id: `att-${crypto.randomUUID()}`,
      userId: user.id,
      userName: user.name,
      userRole: user.role,
      score,
      wrongCount,
      total,
      percentage,
      elapsedSeconds: safeElapsed,
      submittedAt: new Date().toISOString(),
    };

    store.recordQuizAttempt(attempt);
    store.updatePresence(user.id, 'Online', `Concluiu atividade (${score}/${total})`);

    res.json({ attempt, results });
  });

  // Feedback (Sugestões / Melhorias / Reclamações):
  // - Aluno & Professor see ONLY their own submissions and the Admin's reply to them
  // - Administrador sees ALL submissions from all Alunos and Professores
  app.get('/api/feedback', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role === 'Administrador') {
      res.json({ feedback: store.getAllFeedbackForAdmin() });
      return;
    }
    res.json({ feedback: store.getFeedbackForUser(user.id) });
  });

  // Submit Sugestão, Melhoria or Reclamação (Aluno & Professor ONLY)
  app.post('/api/feedback', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role !== 'Aluno' && user.role !== 'Professor') {
      res.status(403).json({
        error: 'Apenas alunos e professores enviam sugestões ou reclamações por este canal.',
      });
      return;
    }

    const { category, subject, message } = req.body ?? {};
    const validCategories: FeedbackCategory[] = ['Sugestão', 'Melhoria', 'Reclamação'];
    if (!validCategories.includes(category as FeedbackCategory)) {
      res.status(400).json({ error: 'Selecione uma categoria válida: Sugestão, Melhoria ou Reclamação.' });
      return;
    }
    if (typeof subject !== 'string' || subject.trim().length < 3 || subject.trim().length > 120) {
      res.status(400).json({ error: 'Informe um assunto entre 3 e 120 caracteres.' });
      return;
    }
    if (typeof message !== 'string' || message.trim().length < 5 || message.trim().length > 1500) {
      res.status(400).json({ error: 'Escreva sua mensagem com 5 a 1500 caracteres.' });
      return;
    }

    const entry = store.createFeedback({
      userId: user.id,
      userName: user.name,
      userRole: user.role,
      userEmail: user.email,
      category: category as FeedbackCategory,
      subject: subject.trim(),
      message: message.trim(),
    });

    store.updatePresence(user.id, 'Online', `Enviou ${category} à administração`);
    res.status(201).json({
      entry,
      feedback: store.getFeedbackForUser(user.id),
    });
  });

  // Reply to a student/professor submission (Administrador ONLY)
  app.post('/api/feedback/:id/reply', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role !== 'Administrador') {
      res.status(403).json({
        error: 'Acesso negado: apenas o Administrador pode visualizar e responder às mensagens enviadas.',
      });
      return;
    }

    const id = req.params.id;
    if (!isSafeId(id)) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }

    const { reply } = req.body ?? {};
    if (typeof reply !== 'string' || reply.trim().length < 3 || reply.trim().length > 1500) {
      res.status(400).json({ error: 'Escreva uma resposta entre 3 e 1500 caracteres.' });
      return;
    }

    const updated = store.replyToFeedback(id, user.name, reply.trim());
    if (!updated) {
      res.status(404).json({ error: 'Registro não encontrado.' });
      return;
    }

    store.updatePresence(
      user.id,
      'Online',
      `Respondeu ${updated.userRole} (${updated.userName})`
    );
    res.json({
      entry: updated,
      feedback: store.getAllFeedbackForAdmin(),
    });
  });

  // Delete a feedback entry (Administrador ONLY)
  app.delete('/api/feedback/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role !== 'Administrador') {
      res.status(403).json({
        error: 'Acesso negado: apenas o Administrador pode excluir registros de ouvidoria.',
      });
      return;
    }

    const id = req.params.id;
    if (!isSafeId(id)) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }

    const removed = store.deleteFeedback(id);
    if (!removed) {
      res.status(404).json({ error: 'Registro não encontrado.' });
      return;
    }
    res.json({ ok: true, feedback: store.getAllFeedbackForAdmin() });
  });

  // Private Student-to-Professor Questions ("Perguntas"):
  // - Aluno sees ONLY their own sent questions and the professor's reply to them
  // - Professor sees ONLY questions addressed specifically to them (professorId === user.id)
  // - Administrador sees all for moderation
  app.get('/api/student-questions', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role === 'Aluno') {
      res.json({ questions: store.getQuestionsForStudent(user.id) });
      return;
    }
    if (user.role === 'Professor') {
      res.json({ questions: store.getQuestionsForProfessor(user.id) });
      return;
    }
    res.json({ questions: store.getAllStudentQuestionsForAdmin() });
  });

  // Aluno sends a question to a specific registered Professor
  app.post('/api/student-questions', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role !== 'Aluno') {
      res.status(403).json({
        error: 'Apenas alunos podem enviar perguntas diretamente aos professores por esta aba.',
      });
      return;
    }

    const { professorId, subject, question } = req.body ?? {};
    if (typeof professorId !== 'string' || !isSafeId(professorId)) {
      res.status(400).json({ error: 'Selecione um professor cadastrado válido.' });
      return;
    }

    const targetProfessor = store.findUserById(professorId);
    if (!targetProfessor || targetProfessor.role !== 'Professor') {
      res.status(404).json({ error: 'Professor escolhido não encontrado.' });
      return;
    }

    if (typeof subject !== 'string' || subject.trim().length < 3 || subject.trim().length > 120) {
      res.status(400).json({ error: 'Informe um assunto entre 3 e 120 caracteres.' });
      return;
    }
    if (typeof question !== 'string' || question.trim().length < 5 || question.trim().length > 1500) {
      res.status(400).json({ error: 'Escreva sua pergunta com 5 a 1500 caracteres.' });
      return;
    }

    const entry = store.createStudentQuestion({
      studentId: user.id,
      studentName: user.name,
      studentEmail: user.email,
      professorId: targetProfessor.id,
      professorName: targetProfessor.name,
      subject: subject.trim(),
      question: question.trim(),
    });

    store.updatePresence(user.id, 'Online', `Enviou pergunta para ${targetProfessor.name}`);
    res.status(201).json({
      entry,
      questions: store.getQuestionsForStudent(user.id),
    });
  });

  // ONLY the chosen Professor (or Administrador) can reply to that student's question
  app.post('/api/student-questions/:id/reply', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role !== 'Professor' && user.role !== 'Administrador') {
      res.status(403).json({
        error: 'Acesso negado: apenas o professor escolhido pelo aluno pode responder a esta pergunta.',
      });
      return;
    }

    const id = req.params.id;
    if (!isSafeId(id)) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }

    const existing = store.getStudentQuestionById(id);
    if (!existing) {
      res.status(404).json({ error: 'Pergunta não encontrada.' });
      return;
    }

    if (user.role === 'Professor' && existing.professorId !== user.id) {
      res.status(403).json({
        error: 'Acesso negado: esta pergunta foi enviada exclusivamente para outro professor.',
      });
      return;
    }

    const { reply } = req.body ?? {};
    if (typeof reply !== 'string' || reply.trim().length < 3 || reply.trim().length > 1500) {
      res.status(400).json({ error: 'Escreva uma resposta entre 3 e 1500 caracteres.' });
      return;
    }

    const updated = store.replyToStudentQuestion(id, user.name, reply.trim());
    if (!updated) {
      res.status(404).json({ error: 'Pergunta não encontrada.' });
      return;
    }

    store.updatePresence(user.id, 'Online', `Respondeu pergunta do aluno ${updated.studentName}`);
    res.json({
      entry: updated,
      questions:
        user.role === 'Administrador'
          ? store.getAllStudentQuestionsForAdmin()
          : store.getQuestionsForProfessor(user.id),
    });
  });

  // Administrador can delete a student question if needed
  app.delete('/api/student-questions/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (user.role !== 'Administrador') {
      res.status(403).json({
        error: 'Acesso negado: apenas o Administrador pode excluir perguntas.',
      });
      return;
    }

    const id = req.params.id;
    if (!isSafeId(id)) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }

    const removed = store.deleteStudentQuestion(id);
    if (!removed) {
      res.status(404).json({ error: 'Pergunta não encontrada.' });
      return;
    }
    res.json({ ok: true, questions: store.getAllStudentQuestionsForAdmin() });
  });

  // Serve Vite middleware in development or static dist in production
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const publicDir = path.resolve(process.cwd(), 'public');
    app.use(express.static(publicDir));
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Basileia Seminário Teológico ativo em http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Erro ao iniciar servidor Basileia:', err);
  process.exit(1);
});
