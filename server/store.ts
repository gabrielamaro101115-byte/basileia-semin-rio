import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DAILY_VERSES } from './dailyVerses.ts';
import { DEFAULT_STUDY_MODULES } from '../src/types.ts';
import type {
  AdminAccountEntry,
  CommunityMember,
  DailyVerse,
  FeedbackCategory,
  FeedbackEntry,
  MaterialType,
  ProfessorFormation,
  ProfessorProfile,
  PublicUser,
  QuizAttemptSummary,
  QuizQuestionAdmin,
  QuizQuestionPublic,
  StudentQuestionEntry,
  StudyMaterial,
  StudyModule,
  StudyModuleItem,
  UserRole,
} from '../src/types.ts';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  passwordHash: string;
  salt: string;
  currentActivity: string;
  status: 'Online' | 'Offline';
  lastSeenAt: string;
  createdAt: string;
  formations?: ProfessorFormation[];
}

export type QuizQuestionInternal = QuizQuestionAdmin;

export interface ProfessorCodeRecord {
  hash: string;
  salt: string;
  createdAt: string;
}

export interface AdminSecretsRecord {
  keywordHash: string;
  keywordSalt: string;
  recognitionHash: string;
  recognitionSalt: string;
  createdAt: string;
}

export interface DailyVerseRecord {
  index: number;
  selectedAt: number;
}

export interface DatabaseState {
  users: StoredUser[];
  professorCode: ProfessorCodeRecord | null;
  adminSecrets: AdminSecretsRecord | null;
  dailyVerse: DailyVerseRecord | null;
  modules: StudyModuleItem[];
  materials: StudyMaterial[];
  quizQuestions: QuizQuestionInternal[];
  quizAttempts: QuizAttemptSummary[];
  feedbackItems: FeedbackEntry[];
  studentQuestions: StudentQuestionEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function getUploadsDir(): string {
  ensureDirs();
  return UPLOADS_DIR;
}

function createInitialData(): DatabaseState {
  const now = Date.now();
  const iso = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString();

  const modules: StudyModuleItem[] = DEFAULT_STUDY_MODULES.map((name, idx) => ({
    id: `mod-${idx + 1}`,
    name,
    createdAt: iso(1440 * 7 - idx),
  }));

  const materials: StudyMaterial[] = [
    {
      id: 'mat-fund-01',
      title: 'Introdução à Vocação Ministerial e Teologia Bíblica',
      module: 'Módulo 1 — Fundamentos',
      type: 'PDF',
      description:
        'Apostila introdutória sobre os fundamentos do chamado cristão, metodologia de estudo teológico e a centralidade das Escrituras na formação do obreiro.',
      url: '/api/materials/mat-fund-01/pdf',
      isBuiltInPdf: true,
      durationOrPages: '18 páginas · Apostila',
      authorName: 'Coordenação Acadêmica',
      authorId: 'system-curriculum',
      createdAt: iso(1440 * 6),
    },
    {
      id: 'mat-fund-02',
      title: 'Espiritualidade Reformada e Disciplinas da Piedade',
      module: 'Módulo 1 — Fundamentos',
      type: 'Videoaula',
      description:
        'Aula expositiva sobre leitura devocional, oração perseverante e o equilíbrio entre rigor intelectual e piedade cristã no seminário.',
      url: 'https://www.youtube.com/watch?v=9bZkp7q19f0',
      durationOrPages: '42 min · Aula gravada',
      authorName: 'Coordenação Acadêmica',
      authorId: 'system-curriculum',
      createdAt: iso(1440 * 5),
    },
    {
      id: 'mat-bib-01',
      title: 'Princípios de Hermenêutica Gramático-Histórica',
      module: 'Módulo 2 — Bíblia e Interpretação',
      type: 'PDF',
      description:
        'Guia prático de interpretação bíblica abordando gêneros literários, contexto histórico, análise lexical e teologia bíblica.',
      url: '/api/materials/mat-bib-01/pdf',
      isBuiltInPdf: true,
      durationOrPages: '24 páginas · Apostila',
      authorName: 'Coordenação Acadêmica',
      authorId: 'system-curriculum',
      createdAt: iso(1440 * 4),
    },
    {
      id: 'mat-bib-02',
      title: 'Panorama do Pentateuco e a Teologia da Aliança',
      module: 'Módulo 2 — Bíblia e Interpretação',
      type: 'Link',
      description:
        'Acervo digital de referência bíblica com concordância, léxicos hebraico/grego e comentários exegéticos recomendados pela coordenação.',
      url: 'https://www.biblegateway.com/',
      durationOrPages: 'Recurso externo · Referência',
      authorName: 'Coordenação Acadêmica',
      authorId: 'system-curriculum',
      createdAt: iso(1440 * 3),
    },
    {
      id: 'mat-sist-01',
      title: 'Bibliologia: Revelação, Inspiração e Autoridade das Escrituras',
      module: 'Módulo 3 — Teologia Sistemática',
      type: 'PDF',
      description:
        'Estudo sistemático sobre revelação geral e especial, inerrância bíblica, cânon sagrado e suficiência da Palavra de Deus.',
      url: '/api/materials/mat-sist-01/pdf',
      isBuiltInPdf: true,
      durationOrPages: '29 páginas · Apostila',
      authorName: 'Coordenação Acadêmica',
      authorId: 'system-curriculum',
      createdAt: iso(1440 * 2),
    },
    {
      id: 'mat-sist-02',
      title: 'Cristologia: As Duas Naturezas e a Obra Redentora de Cristo',
      module: 'Módulo 3 — Teologia Sistemática',
      type: 'Videoaula',
      description:
        'Exposição teológica dos concílios cristológicos (Niceia e Calcedônia) e da tríplice função de Cristo como Profeta, Sacerdote e Rei.',
      url: 'https://vimeo.com/76979871',
      durationOrPages: '51 min · Aula gravada',
      authorName: 'Coordenação Acadêmica',
      authorId: 'system-curriculum',
      createdAt: iso(1440 * 1),
    },
    {
      id: 'mat-hist-01',
      title: 'Os Pais da Igreja e a Defesa da Ortodoxia (Séculos II–V)',
      module: 'Módulo 4 — História da Igreja',
      type: 'PDF',
      description:
        'Síntese histórica sobre os Padres Apostólicos, apologistas, controvérsias trinitárias e a formação dos credos ecumênicos.',
      url: '/api/materials/mat-hist-01/pdf',
      isBuiltInPdf: true,
      durationOrPages: '21 páginas · Apostila',
      authorName: 'Coordenação Acadêmica',
      authorId: 'system-curriculum',
      createdAt: iso(600),
    },
    {
      id: 'mat-hist-02',
      title: 'Reforma Protestante do Século XVI e os Cinco Solas',
      module: 'Módulo 4 — História da Igreja',
      type: 'Link',
      description:
        'Biblioteca histórica digital com confissões de fé reformadas, documentos da Reforma e fontes primárias comentadas.',
      url: 'https://www.monergism.com/',
      durationOrPages: 'Acervo histórico · Referência',
      authorName: 'Coordenação Acadêmica',
      authorId: 'system-curriculum',
      createdAt: iso(180),
    },
  ];

  const quizQuestions: QuizQuestionInternal[] = [
    {
      id: 'q-01',
      module: 'Módulo 1 — Fundamentos',
      question: 'Qual é o objeto formal primário do estudo teológico na tradição cristã clássica?',
      options: [
        'A especulação filosófica desvinculada das Escrituras',
        'Deus e todas as coisas em relação a Deus, conforme reveladas na Palavra',
        'Apenas os costumes socioculturais da antiguidade mediterrânea',
        'A administração financeira de instituições religiosas',
      ],
      correctIndex: 1,
      explanation:
        'Na teologia clássica, a teologia estuda a Deus e tudo o que se relaciona a Ele à luz da Sua autorrevelação nas Escrituras Sagradas.',
    },
    {
      id: 'q-02',
      module: 'Módulo 1 — Fundamentos',
      question: 'Em 2 Timóteo 3:16-17, o termo grego "theopneustos" ("inspirada por Deus") indica que a Escritura é:',
      options: [
        'Um produto exclusivo da criatividade humana',
        'Sopro de Deus, possuindo autoridade divina para ensinar, repreender e instruir',
        'Aplicável somente ao período apostólico do primeiro século',
        'Equivalente às tradições orais não registradas',
      ],
      correctIndex: 1,
      explanation:
        'Theopneustos significa literalmente "soprada por Deus", afirmando a origem divina e a autoridade normativa das Escrituras.',
    },
    {
      id: 'q-03',
      module: 'Módulo 2 — Bíblia e Interpretação',
      question: 'O princípio hermenêutico "Scriptura sui ipsius interpres" afirma que:',
      options: [
        'Cada leitor cria um significado subjetivo independente do texto',
        'A própria Escritura interpreta a Escritura, sendo as passagens claras guias para as mais difíceis',
        'Somente os livros poéticos podem ser interpretados literalmente',
        'O contexto histórico é irrelevante para a exegese bíblica',
      ],
      correctIndex: 1,
      explanation:
        'O princípio da analogia da Escritura ensina que o texto bíblico possui unidade orgânica e textos mais claros iluminam os mais obscuros.',
    },
    {
      id: 'q-04',
      module: 'Módulo 2 — Bíblia e Interpretação',
      question: 'Na hermenêutica gramático-histórica, qual é a primeira tarefa do intérprete ao analisar um texto?',
      options: [
        'Aplicar alegorias místicas antes de observar o sentido literal',
        'Compreender o sentido pretendido pelo autor humano original no seu contexto histórico e literário',
        'Ignorar o gênero literário da passagem estudada',
        'Traduzir diretamente para aplicações contemporâneas sem análise lexical',
      ],
      correctIndex: 1,
      explanation:
        'A exegese fiel parte do significado intencionado pelo autor no contexto histórico, gramatical e literário em que o texto foi escrito.',
    },
    {
      id: 'q-05',
      module: 'Módulo 3 — Teologia Sistemática',
      question: 'O que define a doutrina bíblica da Trindade conforme formulada nos credos ecumênicos?',
      options: [
        'Três deuses distintos que cooperam entre si',
        'Um único Deus que apenas muda de aparência histórica (modalismo)',
        'Um único Deus eternamente subsistente em três Pessoas distintas: Pai, Filho e Espírito Santo',
        'O Filho e o Espírito como criaturas superiores ao homem, porém inferiores ao Pai',
      ],
      correctIndex: 2,
      explanation:
        'A ortodoxia cristã confessa um só Deus em essência (ousia) e três Pessoas eternas e coiguais (hypostaseis): Pai, Filho e Espírito Santo.',
    },
    {
      id: 'q-06',
      module: 'Módulo 3 — Teologia Sistemática',
      question: 'Qual foi a formulação central do Concílio de Calcedônia (451 d.C.) sobre a Pessoa de Cristo?',
      options: [
        'Cristo possui apenas natureza divina, tendo aparência humana',
        'Cristo é verdadeiro Deus e verdadeiro homem, em duas naturezas sem confusão, mudança, divisão ou separação',
        'A natureza humana absorveu completamente a natureza divina após a encarnação',
        'Cristo foi adotado como Filho apenas no batismo no Jordão',
      ],
      correctIndex: 1,
      explanation:
        'A Definição de Calcedônia afirma a união hipostática: uma só Pessoa em duas naturezas íntegras — plenamente divina e plenamente humana.',
    },
    {
      id: 'q-07',
      module: 'Módulo 3 — Teologia Sistemática',
      question: 'Na soteriologia bíblica, o conceito de "justificação" refere-se a:',
      options: [
        'Um processo gradual de aperfeiçoamento moral meritório',
        'Um ato forense de Deus pelo qual o pecador é declarado justo pela fé em Cristo, com base em Sua justiça imputada',
        'A ausência total de tentações na vida cristã',
        'Uma recompensa concedida por obras cerimoniais',
      ],
      correctIndex: 1,
      explanation:
        'A justificação é um veredito judicial gratuito de Deus (Rm 3:24; 5:1), recebido exclusivamente pela fé unida a Cristo.',
    },
    {
      id: 'q-08',
      module: 'Módulo 4 — História da Igreja',
      question: 'Qual concílio do século IV tratou diretamente da controvérsia ariana, afirmando que o Filho é "homoousios" (da mesma substância) do Pai?',
      options: [
        'Concílio de Trento (1545)',
        'Primeiro Concílio de Niceia (325 d.C.)',
        'Concílio de Cartago (397 d.C.)',
        'Concílio de Dort (1618)',
      ],
      correctIndex: 1,
      explanation:
        'Em 325 d.C., o Concílio de Niceia rejeitou o arianismo e confessou que Jesus Cristo é "gerado, não criado, consubstancial (homoousios) ao Pai".',
    },
    {
      id: 'q-09',
      module: 'Módulo 4 — História da Igreja',
      question: 'Quais são os "Cinco Solas" sintetizados pela Reforma Protestante do século XVI?',
      options: [
        'Sola Scriptura, Sola Fide, Sola Gratia, Solus Christus, Soli Deo Gloria',
        'Sola Ecclesia, Sola Traditio, Sola Fide, Solus Papa, Soli Deo Gloria',
        'Sola Ratio, Sola Lex, Sola Gratia, Solus Christus, Sola Opera',
        'Sola Scriptura, Sola Virtus, Sola Caritas, Solus Spiritus, Sola Pax',
      ],
      correctIndex: 0,
      explanation:
        'Os Cinco Solas sintetizam a teologia da Reforma: Somente a Escritura, Somente a Fé, Somente a Graça, Somente Cristo e Glória somente a Deus.',
    },
    {
      id: 'q-10',
      module: 'Módulo 4 — História da Igreja',
      question: 'Agostinho de Hipona destacou-se na história da doutrina cristã especialmente por sua defesa de:',
      options: [
        'A salvação alcançada pelo esforço autônomo da vontade humana (pelagianismo)',
        'A soberania da graça divina na salvação e a teologia da história em "A Cidade de Deus"',
        'A rejeição completa do Antigo Testamento',
        'A separação entre fé cristã e igreja visível',
      ],
      correctIndex: 1,
      explanation:
        'Contra Pelágio, Agostinho defendeu a necessidade absoluta da graça preveniente e eficaz de Deus e escreveu a monumental obra "A Cidade de Deus".',
    },
  ];

  return {
    users: [],
    professorCode: null,
    adminSecrets: null,
    dailyVerse: null,
    modules,
    materials,
    quizQuestions,
    quizAttempts: [],
    feedbackItems: [],
    studentQuestions: [],
  };
}

class PersistentStore {
  private state: DatabaseState;

  constructor() {
    ensureDirs();
    if (fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Partial<DatabaseState>;
        const initial = createInitialData();
        const loadedMaterials = Array.isArray(parsed.materials)
          ? parsed.materials
          : initial.materials;
        const loadedQuestions = Array.isArray(parsed.quizQuestions)
          ? parsed.quizQuestions
          : initial.quizQuestions;

        const baseModules: StudyModuleItem[] =
          Array.isArray(parsed.modules) && parsed.modules.length > 0
            ? parsed.modules.filter(
                (m): m is StudyModuleItem =>
                  Boolean(m && typeof m.id === 'string' && typeof m.name === 'string' && m.name.trim())
              )
            : initial.modules;

        // Ensure any module names referenced by materials or questions also exist in modules
        const seenNames = new Set(baseModules.map((m) => m.name.toLowerCase()));
        const extraNames: string[] = [];
        for (const mat of loadedMaterials) {
          if (typeof mat.module === 'string' && mat.module.trim() && !seenNames.has(mat.module.toLowerCase())) {
            seenNames.add(mat.module.toLowerCase());
            extraNames.push(mat.module.trim());
          }
        }
        for (const q of loadedQuestions) {
          if (typeof q.module === 'string' && q.module.trim() && !seenNames.has(q.module.toLowerCase())) {
            seenNames.add(q.module.toLowerCase());
            extraNames.push(q.module.trim());
          }
        }
        const mergedModules: StudyModuleItem[] = [
          ...baseModules,
          ...extraNames.map((name) => ({
            id: `mod-${crypto.randomUUID().slice(0, 8)}`,
            name,
            createdAt: new Date().toISOString(),
          })),
        ];

        this.state = {
          users: Array.isArray(parsed.users) ? parsed.users : initial.users,
          professorCode: parsed.professorCode ?? null,
          adminSecrets: parsed.adminSecrets ?? null,
          dailyVerse:
            parsed.dailyVerse &&
            typeof parsed.dailyVerse.index === 'number' &&
            typeof parsed.dailyVerse.selectedAt === 'number'
              ? parsed.dailyVerse
              : null,
          modules: mergedModules,
          materials: loadedMaterials,
          quizQuestions: loadedQuestions,
          quizAttempts: Array.isArray(parsed.quizAttempts)
            ? parsed.quizAttempts.map((a) => ({
                ...a,
                wrongCount:
                  typeof a.wrongCount === 'number'
                    ? a.wrongCount
                    : Math.max(0, (a.total ?? 0) - (a.score ?? 0)),
                userRole:
                  a.userRole === 'Professor' || a.userRole === 'Administrador'
                    ? a.userRole
                    : 'Aluno',
              }))
            : [],
          feedbackItems: Array.isArray(parsed.feedbackItems) ? parsed.feedbackItems : [],
          studentQuestions: Array.isArray(parsed.studentQuestions) ? parsed.studentQuestions : [],
        };
      } catch {
        this.state = createInitialData();
        this.save();
      }
    } else {
      this.state = createInitialData();
      this.save();
    }
  }

  private save(): void {
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(this.state, null, 2), 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
  }

  private getEnvProfessorCode(): string | null {
    const raw = process.env.PROFESSOR_APPROVAL_CODE;
    if (typeof raw === 'string' && raw.trim().length > 0) {
      return raw.trim();
    }
    return null;
  }

  isProfessorCodeConfigured(): { configured: boolean; source: 'env' | 'setup' | 'none' } {
    if (this.getEnvProfessorCode()) {
      return { configured: true, source: 'env' };
    }
    if (this.state.professorCode) {
      return { configured: true, source: 'setup' };
    }
    return { configured: false, source: 'none' };
  }

  claimProfessorCode(code: string): boolean {
    if (this.getEnvProfessorCode() || this.state.professorCode) {
      return false;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(code.trim(), salt, 64).toString('hex');
    this.state.professorCode = {
      hash,
      salt,
      createdAt: new Date().toISOString(),
    };
    this.save();
    return true;
  }

  verifyProfessorCode(candidate: string): boolean {
    const trimmed = candidate.trim();
    if (!trimmed) return false;

    const envCode = this.getEnvProfessorCode();
    if (envCode) {
      const a = Buffer.from(trimmed, 'utf8');
      const b = Buffer.from(envCode, 'utf8');
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    }

    if (!this.state.professorCode) {
      return false;
    }
    const derived = crypto.scryptSync(trimmed, this.state.professorCode.salt, 64);
    const stored = Buffer.from(this.state.professorCode.hash, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  }

  private getEnvAdminKeyword(): string | null {
    const raw = process.env.ADMIN_KEYWORD;
    return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null;
  }

  private getEnvAdminRecognitionCode(): string | null {
    const raw = process.env.ADMIN_RECOGNITION_CODE;
    return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null;
  }

  hasAdminAccount(): boolean {
    return this.state.users.some((u) => u.role === 'Administrador');
  }

  hasAdminSecretsConfigured(): boolean {
    const envOk = Boolean(this.getEnvAdminKeyword() && this.getEnvAdminRecognitionCode());
    return envOk || Boolean(this.state.adminSecrets);
  }

  claimAdminSetup(input: {
    name: string;
    email: string;
    password: string;
    keyword: string;
    recognitionCode: string;
  }): StoredUser | null {
    if (this.hasAdminAccount()) {
      return null;
    }

    const envKw = this.getEnvAdminKeyword();
    const envRec = this.getEnvAdminRecognitionCode();
    if (envKw && envRec) {
      const a = Buffer.from(input.keyword.trim(), 'utf8');
      const b = Buffer.from(envKw, 'utf8');
      const c = Buffer.from(input.recognitionCode.trim(), 'utf8');
      const d = Buffer.from(envRec, 'utf8');
      if (
        a.length !== b.length ||
        !crypto.timingSafeEqual(a, b) ||
        c.length !== d.length ||
        !crypto.timingSafeEqual(c, d)
      ) {
        return null;
      }
    } else if (!this.state.adminSecrets) {
      const kwSalt = crypto.randomBytes(16).toString('hex');
      const kwHash = crypto.scryptSync(input.keyword.trim(), kwSalt, 64).toString('hex');
      const recSalt = crypto.randomBytes(16).toString('hex');
      const recHash = crypto.scryptSync(input.recognitionCode.trim(), recSalt, 64).toString('hex');
      this.state.adminSecrets = {
        keywordHash: kwHash,
        keywordSalt: kwSalt,
        recognitionHash: recHash,
        recognitionSalt: recSalt,
        createdAt: new Date().toISOString(),
      };
    } else {
      if (!this.verifyAdminSecrets(input.keyword, input.recognitionCode)) {
        return null;
      }
    }

    return this.createUser(input.name, input.email, input.password, 'Administrador');
  }

  verifyAdminSecrets(keyword: string, recognitionCode: string): boolean {
    const kwTrim = keyword.trim();
    const recTrim = recognitionCode.trim();
    if (!kwTrim || !recTrim) return false;

    const envKw = this.getEnvAdminKeyword();
    const envRec = this.getEnvAdminRecognitionCode();

    let keywordOk = false;
    if (envKw) {
      const a = Buffer.from(kwTrim, 'utf8');
      const b = Buffer.from(envKw, 'utf8');
      keywordOk = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else if (this.state.adminSecrets) {
      const derived = crypto.scryptSync(kwTrim, this.state.adminSecrets.keywordSalt, 64);
      const stored = Buffer.from(this.state.adminSecrets.keywordHash, 'hex');
      keywordOk = derived.length === stored.length && crypto.timingSafeEqual(derived, stored);
    }

    let recognitionOk = false;
    if (envRec) {
      const a = Buffer.from(recTrim, 'utf8');
      const b = Buffer.from(envRec, 'utf8');
      recognitionOk = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else if (this.state.adminSecrets) {
      const derived = crypto.scryptSync(recTrim, this.state.adminSecrets.recognitionSalt, 64);
      const stored = Buffer.from(this.state.adminSecrets.recognitionHash, 'hex');
      recognitionOk = derived.length === stored.length && crypto.timingSafeEqual(derived, stored);
    }

    return keywordOk && recognitionOk;
  }

  getAllAccountsForAdmin(): AdminAccountEntry[] {
    const twoMinutesAgo = Date.now() - 2 * 60_000;
    return this.state.users
      .map((u) => {
        const recent = new Date(u.lastSeenAt).getTime() >= twoMinutesAgo;
        const computedStatus: 'Online' | 'Offline' = u.status === 'Online' && recent ? 'Online' : 'Offline';
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          status: computedStatus,
          currentActivity: computedStatus === 'Offline' ? 'Sessão encerrada' : u.currentActivity,
          createdAt: u.createdAt,
          formationsCount: Array.isArray(u.formations) ? u.formations.length : 0,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }

  deleteUserAccount(userId: string): boolean {
    const idx = this.state.users.findIndex((u) => u.id === userId);
    if (idx === -1) return false;
    this.state.users.splice(idx, 1);
    this.state.feedbackItems = this.state.feedbackItems.filter((f) => f.userId !== userId);
    this.state.studentQuestions = this.state.studentQuestions.filter(
      (q) => q.studentId !== userId && q.professorId !== userId
    );
    this.save();
    return true;
  }

  findUserByEmail(email: string): StoredUser | undefined {
    const normalized = email.trim().toLowerCase();
    return this.state.users.find((u) => u.email.toLowerCase() === normalized);
  }

  findUserById(id: string): StoredUser | undefined {
    return this.state.users.find((u) => u.id === id);
  }

  toPublicUser(user: StoredUser): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      currentActivity: user.currentActivity,
      status: user.status,
      createdAt: user.createdAt,
    };
  }

  createUser(name: string, email: string, password: string, role: UserRole): StoredUser {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    const now = new Date().toISOString();
    const user: StoredUser = {
      id: `usr-${crypto.randomUUID()}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role,
      passwordHash: hash,
      salt,
      currentActivity: 'Navegando em Visão Geral',
      status: 'Online',
      lastSeenAt: now,
      createdAt: now,
      formations: [],
    };
    this.state.users.unshift(user);
    this.save();
    return user;
  }

  verifyPassword(user: StoredUser, password: string): boolean {
    const derived = crypto.scryptSync(password, user.salt, 64);
    const stored = Buffer.from(user.passwordHash, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  }

  updatePresence(userId: string, status: 'Online' | 'Offline', activity?: string): StoredUser | undefined {
    const user = this.findUserById(userId);
    if (!user) return undefined;
    user.status = status;
    user.lastSeenAt = new Date().toISOString();
    if (activity && activity.trim()) {
      user.currentActivity = activity.trim().slice(0, 100);
    }
    this.save();
    return user;
  }

  getModules(): StudyModuleItem[] {
    return this.state.modules.map((m) => ({ ...m }));
  }

  hasModuleNamed(name: string): boolean {
    if (typeof name !== 'string') return false;
    const trimmed = name.trim();
    return this.state.modules.some((m) => m.name === trimmed);
  }

  createModule(name: string): StudyModuleItem | null {
    const trimmed = name.trim();
    if (this.state.modules.some((m) => m.name.toLowerCase() === trimmed.toLowerCase())) {
      return null;
    }
    const created: StudyModuleItem = {
      id: `mod-${crypto.randomUUID().slice(0, 8)}`,
      name: trimmed,
      createdAt: new Date().toISOString(),
    };
    this.state.modules.push(created);
    this.save();
    return { ...created };
  }

  renameModule(
    id: string,
    newName: string
  ): { oldName: string; module: StudyModuleItem } | 'not_found' | 'duplicate' {
    const mod = this.state.modules.find((m) => m.id === id);
    if (!mod) return 'not_found';

    const trimmed = newName.trim();
    if (
      this.state.modules.some(
        (m) => m.id !== id && m.name.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      return 'duplicate';
    }

    const oldName = mod.name;
    if (oldName === trimmed) {
      return { oldName, module: { ...mod } };
    }

    mod.name = trimmed;
    for (const mat of this.state.materials) {
      if (mat.module === oldName) {
        mat.module = trimmed;
      }
    }
    for (const q of this.state.quizQuestions) {
      if (q.module === oldName) {
        q.module = trimmed;
      }
    }
    this.save();
    return { oldName, module: { ...mod } };
  }

  deleteModule(id: string): 'ok' | 'not_found' | 'last_module' | 'in_use' {
    const idx = this.state.modules.findIndex((m) => m.id === id);
    if (idx === -1) return 'not_found';
    if (this.state.modules.length <= 1) return 'last_module';

    const mod = this.state.modules[idx];
    const usedInMaterials = this.state.materials.some((m) => m.module === mod.name);
    const usedInQuestions = this.state.quizQuestions.some((q) => q.module === mod.name);
    if (usedInMaterials || usedInQuestions) {
      return 'in_use';
    }

    this.state.modules.splice(idx, 1);
    this.save();
    return 'ok';
  }

  getMaterials(): StudyMaterial[] {
    return [...this.state.materials].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  getMaterialById(id: string): StudyMaterial | undefined {
    return this.state.materials.find((m) => m.id === id);
  }

  createMaterial(input: {
    id?: string;
    title: string;
    module: StudyModule;
    type: MaterialType;
    description: string;
    url: string;
    hasUploadedPdf?: boolean;
    durationOrPages?: string;
    authorName: string;
    authorId: string;
  }): StudyMaterial {
    const material: StudyMaterial = {
      id: input.id ?? `mat-${crypto.randomUUID()}`,
      title: input.title,
      module: input.module,
      type: input.type,
      description: input.description,
      url: input.url,
      hasUploadedPdf: input.hasUploadedPdf ?? false,
      isBuiltInPdf: false,
      durationOrPages: input.durationOrPages,
      authorName: input.authorName,
      authorId: input.authorId,
      createdAt: new Date().toISOString(),
    };
    this.state.materials.unshift(material);
    this.save();
    return material;
  }

  deleteMaterial(id: string): StudyMaterial | undefined {
    const idx = this.state.materials.findIndex((m) => m.id === id);
    if (idx === -1) return undefined;
    const [removed] = this.state.materials.splice(idx, 1);
    this.save();
    return removed;
  }

  getQuizQuestionsPublic(): QuizQuestionPublic[] {
    return this.state.quizQuestions.map(({ id, module, question, options }) => ({
      id,
      module,
      question,
      options,
    }));
  }

  getQuizQuestionsAdmin(): QuizQuestionAdmin[] {
    return this.state.quizQuestions.map((q) => ({
      ...q,
      options: [...q.options],
    }));
  }

  getQuizQuestionsInternal(): QuizQuestionInternal[] {
    return this.state.quizQuestions;
  }

  createQuizQuestion(input: {
    module: StudyModule;
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }): QuizQuestionAdmin {
    const item: QuizQuestionInternal = {
      id: `q-${crypto.randomUUID().slice(0, 8)}`,
      module: input.module,
      question: input.question,
      options: input.options,
      correctIndex: input.correctIndex,
      explanation: input.explanation,
    };
    this.state.quizQuestions.push(item);
    this.save();
    return item;
  }

  updateQuizQuestion(
    id: string,
    input: {
      module: StudyModule;
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
    }
  ): QuizQuestionAdmin | undefined {
    const existing = this.state.quizQuestions.find((q) => q.id === id);
    if (!existing) return undefined;
    existing.module = input.module;
    existing.question = input.question;
    existing.options = input.options;
    existing.correctIndex = input.correctIndex;
    existing.explanation = input.explanation;
    this.save();
    return { ...existing, options: [...existing.options] };
  }

  deleteQuizQuestion(id: string): boolean {
    const idx = this.state.quizQuestions.findIndex((q) => q.id === id);
    if (idx === -1) return false;
    this.state.quizQuestions.splice(idx, 1);
    this.save();
    return true;
  }

  recordQuizAttempt(attempt: QuizAttemptSummary): void {
    this.state.quizAttempts.unshift(attempt);
    if (this.state.quizAttempts.length > 200) {
      this.state.quizAttempts = this.state.quizAttempts.slice(0, 200);
    }
    this.save();
  }

  getUserQuizAttempts(userId: string): QuizAttemptSummary[] {
    return this.state.quizAttempts.filter((a) => a.userId === userId).slice(0, 20);
  }

  getAllQuizAttempts(): QuizAttemptSummary[] {
    return [...this.state.quizAttempts];
  }

  getDailyVerse(): DailyVerse {
    const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
    const now = Date.now();
    const current = this.state.dailyVerse;

    if (
      !current ||
      current.index < 0 ||
      current.index >= DAILY_VERSES.length ||
      now - current.selectedAt >= TWENTY_FOUR_HOURS_MS
    ) {
      let nextIndex = crypto.randomInt(DAILY_VERSES.length);
      if (DAILY_VERSES.length > 1 && current && nextIndex === current.index) {
        nextIndex = (nextIndex + 1 + crypto.randomInt(DAILY_VERSES.length - 1)) % DAILY_VERSES.length;
      }
      this.state.dailyVerse = {
        index: nextIndex,
        selectedAt: now,
      };
      this.save();
    }

    const record = this.state.dailyVerse!;
    const entry = DAILY_VERSES[record.index];
    return {
      ...entry,
      selectedAt: new Date(record.selectedAt).toISOString(),
      nextRotationAt: new Date(record.selectedAt + TWENTY_FOUR_HOURS_MS).toISOString(),
    };
  }

  getProfessorProfiles(): ProfessorProfile[] {
    return this.state.users
      .filter((u) => u.role === 'Professor')
      .map((u) => ({
        id: u.id,
        name: u.name,
        formations: Array.isArray(u.formations) ? [...u.formations] : [],
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }

  addProfessorFormation(
    userId: string,
    input: { title: string; institution: string; year: string; details?: string }
  ): ProfessorFormation | undefined {
    const user = this.findUserById(userId);
    if (!user || user.role !== 'Professor') return undefined;
    if (!Array.isArray(user.formations)) {
      user.formations = [];
    }
    const formation: ProfessorFormation = {
      id: `frm-${crypto.randomUUID().slice(0, 8)}`,
      title: input.title,
      institution: input.institution,
      year: input.year,
      details: input.details,
      createdAt: new Date().toISOString(),
    };
    user.formations.unshift(formation);
    this.save();
    return formation;
  }

  deleteProfessorFormation(userId: string, formationId: string): boolean {
    const user = this.findUserById(userId);
    if (!user || user.role !== 'Professor' || !Array.isArray(user.formations)) return false;
    const idx = user.formations.findIndex((f) => f.id === formationId);
    if (idx === -1) return false;
    user.formations.splice(idx, 1);
    this.save();
    return true;
  }

  getCommunityMembers(): CommunityMember[] {
    const twoMinutesAgo = Date.now() - 2 * 60_000;
    const registered: CommunityMember[] = this.state.users.map((u) => {
      const recent = new Date(u.lastSeenAt).getTime() >= twoMinutesAgo;
      const computedStatus: 'Online' | 'Offline' = u.status === 'Online' && recent ? 'Online' : 'Offline';
      return {
        id: u.id,
        name: u.name,
        role: u.role,
        currentActivity: computedStatus === 'Offline' ? 'Sessão encerrada' : u.currentActivity,
        status: computedStatus,
        lastSeenAt: u.lastSeenAt,
      };
    });

    return registered.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'Online' ? -1 : 1;
      if (a.role !== b.role) return a.role === 'Professor' ? -1 : 1;
      return a.name.localeCompare(b.name, 'pt-BR');
    });
  }

  createFeedback(input: {
    userId: string;
    userName: string;
    userRole: 'Aluno' | 'Professor';
    userEmail: string;
    category: FeedbackCategory;
    subject: string;
    message: string;
  }): FeedbackEntry {
    const entry: FeedbackEntry = {
      id: `fb-${crypto.randomUUID().slice(0, 12)}`,
      userId: input.userId,
      userName: input.userName,
      userRole: input.userRole,
      userEmail: input.userEmail,
      category: input.category,
      subject: input.subject,
      message: input.message,
      createdAt: new Date().toISOString(),
    };
    this.state.feedbackItems.unshift(entry);
    this.save();
    return entry;
  }

  getFeedbackForUser(userId: string): FeedbackEntry[] {
    return this.state.feedbackItems
      .filter((item) => item.userId === userId)
      .map(({ userEmail: _omitted, ...rest }) => rest)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  getAllFeedbackForAdmin(): FeedbackEntry[] {
    return [...this.state.feedbackItems].sort((a, b) => {
      const aPending = !a.adminReply;
      const bPending = !b.adminReply;
      if (aPending !== bPending) return aPending ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }

  replyToFeedback(feedbackId: string, adminName: string, replyText: string): FeedbackEntry | undefined {
    const entry = this.state.feedbackItems.find((item) => item.id === feedbackId);
    if (!entry) return undefined;
    entry.adminReply = replyText;
    entry.adminReplyBy = adminName;
    entry.adminRepliedAt = new Date().toISOString();
    this.save();
    return { ...entry };
  }

  deleteFeedback(feedbackId: string): boolean {
    const idx = this.state.feedbackItems.findIndex((item) => item.id === feedbackId);
    if (idx === -1) return false;
    this.state.feedbackItems.splice(idx, 1);
    this.save();
    return true;
  }

  createStudentQuestion(input: {
    studentId: string;
    studentName: string;
    studentEmail: string;
    professorId: string;
    professorName: string;
    subject: string;
    question: string;
  }): StudentQuestionEntry {
    const entry: StudentQuestionEntry = {
      id: `sq-${crypto.randomUUID().slice(0, 12)}`,
      studentId: input.studentId,
      studentName: input.studentName,
      studentEmail: input.studentEmail,
      professorId: input.professorId,
      professorName: input.professorName,
      subject: input.subject,
      question: input.question,
      createdAt: new Date().toISOString(),
    };
    this.state.studentQuestions.unshift(entry);
    this.save();
    const { studentEmail: _omitted, ...publicEntry } = entry;
    return publicEntry;
  }

  getQuestionsForStudent(studentId: string): StudentQuestionEntry[] {
    return this.state.studentQuestions
      .filter((item) => item.studentId === studentId)
      .map(({ studentEmail: _omitted, ...rest }) => rest)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  getQuestionsForProfessor(professorId: string): StudentQuestionEntry[] {
    return this.state.studentQuestions
      .filter((item) => item.professorId === professorId)
      .map(({ studentEmail: _omitted, ...rest }) => rest)
      .sort((a, b) => {
        const aPending = !a.reply;
        const bPending = !b.reply;
        if (aPending !== bPending) return aPending ? -1 : 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }

  getAllStudentQuestionsForAdmin(): StudentQuestionEntry[] {
    return [...this.state.studentQuestions].sort((a, b) => {
      const aPending = !a.reply;
      const bPending = !b.reply;
      if (aPending !== bPending) return aPending ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }

  getStudentQuestionById(id: string): StudentQuestionEntry | undefined {
    return this.state.studentQuestions.find((item) => item.id === id);
  }

  replyToStudentQuestion(
    id: string,
    replierName: string,
    replyText: string
  ): StudentQuestionEntry | undefined {
    const entry = this.state.studentQuestions.find((item) => item.id === id);
    if (!entry) return undefined;
    entry.reply = replyText;
    entry.repliedByName = replierName;
    entry.repliedAt = new Date().toISOString();
    this.save();
    const { studentEmail: _omitted, ...rest } = entry;
    return rest;
  }

  deleteStudentQuestion(id: string): boolean {
    const idx = this.state.studentQuestions.findIndex((item) => item.id === id);
    if (idx === -1) return false;
    this.state.studentQuestions.splice(idx, 1);
    this.save();
    return true;
  }
}

export const store = new PersistentStore();
