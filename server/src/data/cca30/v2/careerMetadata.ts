import { z } from 'zod';
import {
  AptitudeArea,
  ClusterCode,
  RiasecCode,
  TrainingHorizonCode,
  WorkSettingCode,
  WorkValueCode,
} from './questions.js';

export const CCA30_CAREER_METADATA_VERSION = 'cca30-careers-v2.1.0' as const;

export type MetadataReviewStatus =
  | 'PROTOTYPE_ACTIVE'
  | 'PENDING_EXPERT_REVIEW'
  | 'EXPERT_APPROVED';

export interface SourceReference {
  title: string;
  scope: string;
  verificationStatus: 'VERIFIED' | 'NEEDS_VERIFICATION';
}

export interface ClusterDefinition {
  code: ClusterCode;
  name: string;
  usualRiasecLinks: RiasecCode[];
}

export const CLUSTER_CATALOG: Record<ClusterCode, ClusterDefinition> = {
  HLT: { code: 'HLT', name: 'Health and life sciences', usualRiasecLinks: ['I', 'S'] },
  TEC: { code: 'TEC', name: 'Technology and computing', usualRiasecLinks: ['I', 'C', 'R'] },
  ENG: { code: 'ENG', name: 'Engineering and manufacturing', usualRiasecLinks: ['R', 'I'] },
  BUS: { code: 'BUS', name: 'Business, finance and management', usualRiasecLinks: ['E', 'C'] },
  LAW: { code: 'LAW', name: 'Law, government and defence', usualRiasecLinks: ['E', 'S', 'I'] },
  EDU: { code: 'EDU', name: 'Education and human services', usualRiasecLinks: ['S'] },
  CRE: { code: 'CRE', name: 'Creative, media and design', usualRiasecLinks: ['A', 'E'] },
  SCI: { code: 'SCI', name: 'Science, maths and research', usualRiasecLinks: ['I'] },
  AGR: { code: 'AGR', name: 'Agriculture, environment and food', usualRiasecLinks: ['R', 'I'] },
  HOS: { code: 'HOS', name: 'Hospitality, tourism, sports and events', usualRiasecLinks: ['E', 'S'] },
  TRD: { code: 'TRD', name: 'Construction, transport and skilled trades', usualRiasecLinks: ['R', 'C'] },
};

export interface CareerMetadataEntry {
  careerId: string;
  careerName: string;
  primaryCluster: ClusterCode;
  secondaryClusters: ClusterCode[];
  /** @deprecated Kept for backward compatibility; prefer secondaryClusters. */
  secondaryCluster?: ClusterCode;
  riasecProfile: RiasecCode[];
  reasoningRequirements?: AptitudeArea[];
  workSettings: WorkSettingCode[];
  /** @deprecated Kept for backward compatibility; prefer workSettings. */
  workSetting?: WorkSettingCode;
  workValues?: WorkValueCode[];
  educationPrerequisites: {
    typicalStreams: string[];
    mandatorySubjects?: string[];
    mandatoryQualificationNote?: string;
    alternativePathways: string[];
  };
  trainingHorizon: Exclude<TrainingHorizonCode, 'UNDECIDED'>;
  typicalTrainingDuration: string;
  jurisdictionContext: string;
  skillsToDevelop: string[];
  summary: string;
  metadataReviewStatus: MetadataReviewStatus;
  reviewedBy?: string;
  reviewerCredentials?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  sourceReferences?: SourceReference[];
}

export const ClusterCodeSchema = z.enum([
  'HLT', 'TEC', 'ENG', 'BUS', 'LAW', 'EDU', 'CRE', 'SCI', 'AGR', 'HOS', 'TRD',
]);
export const RiasecCodeSchema = z.enum(['R', 'I', 'A', 'S', 'E', 'C']);
export const WorkSettingCodeSchema = z.enum([
  'DESK_BASED', 'PEOPLE_FACING_INDOORS', 'HANDS_ON_WORKPLACE', 'OUTDOOR_OR_MOBILE',
]);
export const WorkValueCodeSchema = z.enum([
  'SECURITY', 'EARNINGS', 'IMPACT', 'CREATIVITY', 'STATUS_LEADERSHIP', 'LEARNING_CHALLENGE', 'WORK_LIFE_BALANCE',
]);
export const TrainingHorizonNonUndecidedSchema = z.enum([
  'UP_TO_1_YEAR', 'ABOUT_3_TO_4_YEARS', 'ABOUT_5_TO_6_YEARS', 'SEVEN_OR_MORE_YEARS',
]);

function isValidReviewDate(val: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(val.trim())) return false;
  return !Number.isNaN(Date.parse(val));
}

export const CareerMetadataEntrySchema = z.object({
  careerId: z.string().min(1),
  careerName: z.string().min(1),
  primaryCluster: ClusterCodeSchema,
  secondaryClusters: z.array(ClusterCodeSchema),
  secondaryCluster: ClusterCodeSchema.optional(),
  riasecProfile: z.array(RiasecCodeSchema),
  reasoningRequirements: z.array(z.enum(['Numerical', 'Verbal', 'Abstract and spatial'])).optional(),
  workSettings: z.array(WorkSettingCodeSchema),
  workSetting: WorkSettingCodeSchema.optional(),
  workValues: z.array(WorkValueCodeSchema).optional(),
  educationPrerequisites: z.object({
    typicalStreams: z.array(z.string().min(1)).min(1),
    mandatorySubjects: z.array(z.string().min(1)).optional(),
    mandatoryQualificationNote: z.string().optional(),
    alternativePathways: z.array(z.string().min(1)),
  }),
  trainingHorizon: TrainingHorizonNonUndecidedSchema,
  typicalTrainingDuration: z.string().min(1),
  jurisdictionContext: z.string().min(1),
  skillsToDevelop: z.array(z.string().min(1)),
  summary: z.string().min(1),
  metadataReviewStatus: z.enum(['PROTOTYPE_ACTIVE', 'PENDING_EXPERT_REVIEW', 'EXPERT_APPROVED']),
  reviewedBy: z.string().trim().min(1).optional(),
  reviewerCredentials: z.string().trim().min(1).optional(),
  reviewedAt: z.string().trim().refine(isValidReviewDate, { message: 'reviewedAt must be a valid ISO date (YYYY-MM-DD)' }).optional(),
  reviewNotes: z.string().optional(),
  sourceReferences: z.array(z.object({
    title: z.string().min(1),
    scope: z.string().min(1),
    verificationStatus: z.enum(['VERIFIED', 'NEEDS_VERIFICATION']),
  })).optional(),
}).superRefine((entry, ctx) => {
  if (entry.metadataReviewStatus === 'EXPERT_APPROVED') {
    if (!entry.reviewedBy) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `EXPERT_APPROVED career ${entry.careerId} requires reviewedBy`,
        path: ['reviewedBy'],
      });
    }
    if (!entry.reviewerCredentials) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `EXPERT_APPROVED career ${entry.careerId} requires reviewerCredentials`,
        path: ['reviewerCredentials'],
      });
    }
    if (!entry.reviewedAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `EXPERT_APPROVED career ${entry.careerId} requires a valid reviewedAt date`,
        path: ['reviewedAt'],
      });
    }
  }
});

/**
 * Legacy bundled career IDs mapped to their Phase 4B split replacement IDs.
 * Preserves historical saved assessment results without deleting old references.
 */
export const LEGACY_CAREER_ID_MAP: Record<string, string[]> = {
  'chartered-accountant-analyst': ['chartered-accountant', 'corporate-financial-analyst'],
  'lawyer-policy-analyst': ['lawyer', 'public-policy-analyst'],
  'educator-counsellor': ['school-teacher', 'school-counsellor'],
  'veterinary-agricultural-scientist': ['agricultural-scientist', 'veterinarian'],
  'hospitality-sports-manager': ['hospitality-manager', 'event-manager', 'sports-manager'],
  'skilled-trades-aviation-tech': ['electrical-technician', 'aviation-maintenance-engineer'],
};

export function resolveCareerIds(careerId: string): string[] {
  return LEGACY_CAREER_ID_MAP[careerId] ?? [careerId];
}

export function normalizeWorkSettings(career: Pick<CareerMetadataEntry, 'workSettings' | 'workSetting'>): WorkSettingCode[] {
  if (career.workSettings && career.workSettings.length > 0) return career.workSettings;
  return career.workSetting ? [career.workSetting] : [];
}

export function normalizeSecondaryClusters(career: Pick<CareerMetadataEntry, 'secondaryClusters' | 'secondaryCluster'>): ClusterCode[] {
  if (career.secondaryClusters && career.secondaryClusters.length > 0) return career.secondaryClusters;
  return career.secondaryCluster ? [career.secondaryCluster] : [];
}

/**
 * Phase 4B.1 Career Catalogue:
 * - 21 PROTOTYPE_ACTIVE records (8 existing + 13 split replacements; not yet externally expert-validated)
 * - 23 PENDING_EXPERT_REVIEW candidate records (excluded from normal student recommendations)
 * - 0 EXPERT_APPROVED records (requires qualified reviewer sign-off)
 */
export const CCA30_CAREER_METADATA: CareerMetadataEntry[] = [
  // ── Existing Unsplit Approved Records (8) ─────────────────────────────────────────────
  {
    careerId: 'software-developer',
    careerName: 'Software Developer',
    primaryCluster: 'TEC',
    secondaryClusters: [],
    riasecProfile: ['I', 'C', 'R'],
    reasoningRequirements: ['Numerical', 'Abstract and spatial'],
    workSettings: ['DESK_BASED'],
    workValues: ['LEARNING_CHALLENGE', 'CREATIVITY', 'EARNINGS'],
    educationPrerequisites: {
      typicalStreams: ['Science (PCM)', 'Computer Science / IT', 'Any stream via BCA / bridge coursework'],
      alternativePathways: ['3-year Diploma in Computer Engineering', 'BCA / B.Sc. IT -> MCA', 'Portfolio-based coding bootcamps + undergraduate degree'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '3–4 years (B.Tech / BCA / B.Sc. CS) or 1-year diploma + portfolio',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Programming fundamentals', 'Data structures & algorithms', 'Version control (Git)'],
    summary: 'Designs, builds, and tests software applications and digital systems.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
    reviewNotes: 'Clarified BCA/MCA and non-PCM entry routes.',
  },
  {
    careerId: 'data-analyst',
    careerName: 'Data Analyst',
    primaryCluster: 'TEC',
    secondaryClusters: ['BUS'],
    riasecProfile: ['I', 'C'],
    reasoningRequirements: ['Numerical', 'Verbal'],
    workSettings: ['DESK_BASED'],
    workValues: ['LEARNING_CHALLENGE', 'SECURITY'],
    educationPrerequisites: {
      typicalStreams: ['Science (Maths)', 'Commerce with Maths/Statistics', 'Economics'],
      alternativePathways: ['B.Sc. Statistics / Data Science', 'B.Com + Analytics certification'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '3–4 years undergraduate degree with quantitative coursework',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['SQL & spreadsheets', 'Statistical reasoning', 'Data visualization'],
    summary: 'Interprets datasets and builds reports to support evidence-based decisions.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
  },
  {
    careerId: 'mechanical-engineer',
    careerName: 'Mechanical Engineer',
    primaryCluster: 'ENG',
    secondaryClusters: [],
    riasecProfile: ['R', 'I'],
    reasoningRequirements: ['Numerical', 'Abstract and spatial'],
    workSettings: ['HANDS_ON_WORKPLACE'],
    workValues: ['LEARNING_CHALLENGE', 'SECURITY'],
    educationPrerequisites: {
      typicalStreams: ['Science (Physics, Chemistry, Mathematics)'],
      mandatorySubjects: ['Physics', 'Mathematics'],
      mandatoryQualificationNote: 'Accredited B.E./B.Tech in Mechanical Engineering typically requires Physics and Mathematics at Class 11–12.',
      alternativePathways: ['3-year Polytechnic Diploma in Mechanical Engineering -> Lateral Entry B.Tech'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '4 years (B.E./B.Tech) or 3-year diploma',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['CAD & technical drawing', 'Applied mechanics', 'Prototyping & workshop safety'],
    summary: 'Designs, tests, and improves mechanical systems, tools, and manufacturing processes.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
  },
  {
    careerId: 'physician-doctor',
    careerName: 'Medical Doctor / Physician',
    primaryCluster: 'HLT',
    secondaryClusters: [],
    riasecProfile: ['I', 'S'],
    reasoningRequirements: ['Verbal', 'Numerical'],
    workSettings: ['PEOPLE_FACING_INDOORS'],
    workValues: ['IMPACT', 'SECURITY', 'LEARNING_CHALLENGE'],
    educationPrerequisites: {
      typicalStreams: ['Science (Physics, Chemistry, Biology)'],
      mandatorySubjects: ['Biology', 'Chemistry', 'Physics'],
      mandatoryQualificationNote: 'MBBS / medical licensure requires Physics, Chemistry, and Biology at Class 11–12 and qualifying entrance exams (e.g., NEET-UG).',
      alternativePathways: ['Allied health sciences (Physiotherapy, Lab Technology, Public Health, Biotechnology)'],
    },
    trainingHorizon: 'SEVEN_OR_MORE_YEARS',
    typicalTrainingDuration: '5.5 years MBBS + 3 years specialization (7+ years total)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Biological sciences', 'Patient communication', 'Clinical observation'],
    summary: 'Diagnoses and treats illness while supporting long-term patient health.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
    sourceReferences: [{ title: 'NMC MBBS Eligibility Guidelines', scope: 'PCB & NEET-UG prerequisite', verificationStatus: 'NEEDS_VERIFICATION' }],
  },
  {
    careerId: 'physiotherapist',
    careerName: 'Physiotherapist',
    primaryCluster: 'HLT',
    secondaryClusters: ['HOS'],
    riasecProfile: ['S', 'I', 'R'],
    reasoningRequirements: ['Verbal'],
    workSettings: ['PEOPLE_FACING_INDOORS'],
    workValues: ['IMPACT', 'WORK_LIFE_BALANCE'],
    educationPrerequisites: {
      typicalStreams: ['Science (Biology)'],
      mandatorySubjects: ['Biology'],
      mandatoryQualificationNote: 'BPT (Bachelor of Physiotherapy) typically requires Biology at Class 11–12.',
      alternativePathways: ['Sports rehabilitation assistant certification', 'Occupational therapy'],
    },
    trainingHorizon: 'ABOUT_5_TO_6_YEARS',
    typicalTrainingDuration: '4.5 years BPT (entry practice) + optional 2-year MPT',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Anatomy & kinesiology', 'Empathy & active listening', 'Rehabilitation planning'],
    summary: 'Helps patients recover mobility and physical function through guided therapy.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
    reviewNotes: 'Entry BPT is 4.5 years; mapped to ABOUT_5_TO_6_YEARS including internship/optional MPT.',
  },
  {
    careerId: 'architect',
    careerName: 'Architect',
    primaryCluster: 'CRE',
    secondaryClusters: ['ENG'],
    riasecProfile: ['A', 'R', 'I'],
    reasoningRequirements: ['Abstract and spatial', 'Numerical'],
    workSettings: ['DESK_BASED', 'HANDS_ON_WORKPLACE'],
    workValues: ['CREATIVITY', 'IMPACT'],
    educationPrerequisites: {
      typicalStreams: ['Science (PCM)'],
      mandatorySubjects: ['Mathematics'],
      mandatoryQualificationNote: 'B.Arch registration typically requires Mathematics (and Physics/Chemistry) at Class 11–12 plus NATA/JEE Paper 2.',
      alternativePathways: ['Diploma in Architectural Assistantship', 'Interior & Spatial Design (open to non-PCM streams)'],
    },
    trainingHorizon: 'ABOUT_5_TO_6_YEARS',
    typicalTrainingDuration: '5 years (B.Arch)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Spatial visualization', 'Sketching & 3D CAD', 'Sustainable materials'],
    summary: 'Designs functional, aesthetic buildings and spatial environments across studio design and site visits.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
    reviewNotes: 'Updated workSettings to include both DESK_BASED (CAD/design) and HANDS_ON_WORKPLACE (models/site visits).',
  },
  {
    careerId: 'ux-visual-designer',
    careerName: 'UX / Visual Designer',
    primaryCluster: 'CRE',
    secondaryClusters: ['TEC'],
    riasecProfile: ['A', 'I', 'E'],
    reasoningRequirements: ['Abstract and spatial', 'Verbal'],
    workSettings: ['DESK_BASED'],
    workValues: ['CREATIVITY', 'LEARNING_CHALLENGE'],
    educationPrerequisites: {
      typicalStreams: ['Any stream (Arts, Science, Commerce)'],
      alternativePathways: ['B.Des / Visual Communication', 'Design portfolio + short UX certification'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '3–4 years B.Des or 1-year intensive design diploma',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Visual hierarchy & typography', 'User research', 'Prototyping tools (Figma)'],
    summary: 'Crafts intuitive digital interfaces, visual systems, and user experiences.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
  },
  {
    careerId: 'research-scientist',
    careerName: 'Research Scientist (Physics / Chemistry / Maths)',
    primaryCluster: 'SCI',
    secondaryClusters: [],
    riasecProfile: ['I'],
    reasoningRequirements: ['Numerical', 'Abstract and spatial', 'Verbal'],
    workSettings: ['DESK_BASED', 'HANDS_ON_WORKPLACE'],
    workValues: ['LEARNING_CHALLENGE', 'IMPACT'],
    educationPrerequisites: {
      typicalStreams: ['Science (PCM / PCB)', 'Mathematics / Statistics'],
      mandatorySubjects: ['Science or Mathematics'],
      mandatoryQualificationNote: 'B.Sc. / Integrated BS-MS programs in core sciences require relevant Class 11–12 Science or Mathematics subjects.',
      alternativePathways: ['Integrated BS-MS (IISER/NISER)', 'B.Sc. + M.Sc. + PhD'],
    },
    trainingHorizon: 'SEVEN_OR_MORE_YEARS',
    typicalTrainingDuration: '5 years (BS-MS / M.Sc.) + 4–5 years PhD for independent research',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Experimental design', 'Quantitative modeling', 'Scientific writing'],
    summary: 'Investigates fundamental scientific questions through experiments, lab work, and theory.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
    reviewNotes: 'Clarified PCM/PCB/Maths pathways and added lab hands-on workSetting.',
  },

  // ── Split Replacement Records (13 Approved) ───────────────────────────────────────────
  {
    careerId: 'chartered-accountant',
    careerName: 'Chartered Accountant',
    primaryCluster: 'BUS',
    secondaryClusters: ['LAW'],
    riasecProfile: ['C', 'E'],
    reasoningRequirements: ['Numerical', 'Verbal'],
    workSettings: ['DESK_BASED'],
    workValues: ['SECURITY', 'EARNINGS'],
    educationPrerequisites: {
      typicalStreams: ['Commerce', 'Any stream after Class 12 for ICAI Foundation'],
      alternativePathways: ['B.Com + ICAI Direct Entry', 'ACCA / CPA'],
    },
    trainingHorizon: 'ABOUT_5_TO_6_YEARS',
    typicalTrainingDuration: '4.5–5.5 years (ICAI Foundation, Intermediate, Articleship & Final)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Financial accounting & auditing', 'Taxation & corporate law', 'Attention to detail'],
    summary: 'Audits financial statements, advises on taxation, and oversees statutory financial compliance.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
    reviewNotes: 'Split from chartered-accountant-analyst.',
  },
  {
    careerId: 'corporate-financial-analyst',
    careerName: 'Corporate Financial Analyst',
    primaryCluster: 'BUS',
    secondaryClusters: ['TEC'],
    riasecProfile: ['C', 'I', 'E'],
    reasoningRequirements: ['Numerical', 'Verbal'],
    workSettings: ['DESK_BASED'],
    workValues: ['EARNINGS', 'LEARNING_CHALLENGE'],
    educationPrerequisites: {
      typicalStreams: ['Commerce', 'Economics / Mathematics', 'Business Administration'],
      alternativePathways: ['BBA / B.Com / B.A. Economics', 'CFA / Financial Modeling certification'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '3–4 years undergraduate degree + optional MBA/CFA',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Financial modeling', 'Valuation & Excel', 'Business communication'],
    summary: 'Evaluates corporate budgets, investment opportunities, and financial performance.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
    reviewNotes: 'Split from chartered-accountant-analyst.',
  },
  {
    careerId: 'lawyer',
    careerName: 'Lawyer',
    primaryCluster: 'LAW',
    secondaryClusters: [],
    riasecProfile: ['E', 'S', 'I'],
    reasoningRequirements: ['Verbal', 'Abstract and spatial'],
    workSettings: ['PEOPLE_FACING_INDOORS', 'DESK_BASED'],
    workValues: ['IMPACT', 'STATUS_LEADERSHIP'],
    educationPrerequisites: {
      typicalStreams: ['Any stream (Humanities, Commerce, Science for 5-year integrated LLB)'],
      alternativePathways: ['5-year Integrated BA/BBA/B.Sc. LLB', '3-year LLB after any bachelor\'s degree'],
    },
    trainingHorizon: 'ABOUT_5_TO_6_YEARS',
    typicalTrainingDuration: '5 years integrated LLB or 3+3 years',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Structured argumentation', 'Legal reading & drafting', 'Advocacy'],
    summary: 'Represents clients, drafts legal instruments, and advises on statutory rights and disputes.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
    reviewNotes: 'Split from lawyer-policy-analyst.',
  },
  {
    careerId: 'public-policy-analyst',
    careerName: 'Public Policy Analyst',
    primaryCluster: 'LAW',
    secondaryClusters: ['BUS', 'SCI'],
    riasecProfile: ['I', 'E', 'S'],
    reasoningRequirements: ['Verbal', 'Numerical'],
    workSettings: ['DESK_BASED', 'PEOPLE_FACING_INDOORS'],
    workValues: ['IMPACT', 'LEARNING_CHALLENGE'],
    educationPrerequisites: {
      typicalStreams: ['Humanities / Political Science / Economics', 'Any undergraduate degree'],
      alternativePathways: ['B.A. Economics/Political Science -> Master of Public Policy (MPP)', 'Policy fellowship'],
    },
    trainingHorizon: 'ABOUT_5_TO_6_YEARS',
    typicalTrainingDuration: '3-year bachelor\'s + 2-year Master of Public Policy',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Policy research & data analysis', 'Stakeholder synthesis', 'Policy brief writing'],
    summary: 'Researches government programs, evaluates social impact, and designs policy recommendations.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
    reviewNotes: 'Split from lawyer-policy-analyst.',
  },
  {
    careerId: 'school-teacher',
    careerName: 'School Teacher',
    primaryCluster: 'EDU',
    secondaryClusters: [],
    riasecProfile: ['S', 'A'],
    reasoningRequirements: ['Verbal'],
    workSettings: ['PEOPLE_FACING_INDOORS'],
    workValues: ['IMPACT', 'WORK_LIFE_BALANCE'],
    educationPrerequisites: {
      typicalStreams: ['Any stream aligned with teaching subject'],
      alternativePathways: ['4-year Integrated Teacher Education Programme (ITEP)', 'Bachelor\'s + B.Ed. + TET/CTET'],
    },
    trainingHorizon: 'ABOUT_5_TO_6_YEARS',
    typicalTrainingDuration: '4–5 years (Integrated B.Ed. or Bachelor\'s + B.Ed.)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Lesson facilitation', 'Classroom management', 'Subject pedagogy'],
    summary: 'Designs lessons, teaches core subjects, and supports academic growth in schools.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
    reviewNotes: 'Split from educator-counsellor.',
  },
  {
    careerId: 'school-counsellor',
    careerName: 'School Counsellor',
    primaryCluster: 'EDU',
    secondaryClusters: ['HLT'],
    riasecProfile: ['S', 'I'],
    reasoningRequirements: ['Verbal'],
    workSettings: ['PEOPLE_FACING_INDOORS'],
    workValues: ['IMPACT', 'WORK_LIFE_BALANCE'],
    educationPrerequisites: {
      typicalStreams: ['Humanities / Psychology', 'Any stream into B.A./B.Sc. Psychology'],
      alternativePathways: ['B.A./B.Sc. Psychology + M.A./M.Sc. Counselling Psychology', 'PG Diploma in Guidance & Counselling'],
    },
    trainingHorizon: 'ABOUT_5_TO_6_YEARS',
    typicalTrainingDuration: '5 years (3-year bachelor\'s + 2-year master\'s in Psychology/Counselling)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Active listening & empathy', 'Adolescent development', 'Career & academic guidance'],
    summary: 'Supports students with emotional wellbeing, study habits, and educational transitions.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
    reviewNotes: 'Split from educator-counsellor.',
  },
  {
    careerId: 'agricultural-scientist',
    careerName: 'Agricultural Scientist',
    primaryCluster: 'AGR',
    secondaryClusters: ['SCI'],
    riasecProfile: ['R', 'I'],
    reasoningRequirements: ['Numerical', 'Verbal'],
    workSettings: ['OUTDOOR_OR_MOBILE', 'DESK_BASED'],
    workValues: ['IMPACT', 'WORK_LIFE_BALANCE'],
    educationPrerequisites: {
      typicalStreams: ['Science (PCB / PCM / Agriculture)'],
      mandatorySubjects: ['Biology or Agriculture or Mathematics'],
      mandatoryQualificationNote: 'B.Sc. (Hons.) Agriculture typically requires Class 12 Science (PCB, PCM, or Agriculture).',
      alternativePathways: ['B.Sc. Agriculture -> M.Sc. Agronomy / Soil Science', 'Agri-business management'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '4 years (B.Sc. Agriculture)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Crop & soil science', 'Field experimentation', 'Sustainable resource management'],
    summary: 'Improves crop yields, soil health, and climate-resilient farming practices.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
    reviewNotes: 'Split from veterinary-agricultural-scientist.',
  },
  {
    careerId: 'veterinarian',
    careerName: 'Veterinarian',
    primaryCluster: 'AGR',
    secondaryClusters: ['HLT'],
    riasecProfile: ['R', 'I', 'S'],
    reasoningRequirements: ['Numerical', 'Verbal'],
    workSettings: ['HANDS_ON_WORKPLACE', 'OUTDOOR_OR_MOBILE'],
    workValues: ['IMPACT', 'SECURITY'],
    educationPrerequisites: {
      typicalStreams: ['Science (Physics, Chemistry, Biology)'],
      mandatorySubjects: ['Biology', 'Chemistry', 'Physics'],
      mandatoryQualificationNote: 'B.V.Sc. & A.H. in India requires Physics, Chemistry, and Biology at Class 12 and qualifying NEET/state veterinary entrance.',
      alternativePathways: ['Para-veterinary / livestock assistant diploma', 'Animal nutrition & dairy technology'],
    },
    trainingHorizon: 'ABOUT_5_TO_6_YEARS',
    typicalTrainingDuration: '5.5 years (B.V.Sc. & A.H. including 1-year internship)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Animal anatomy & clinical care', 'Calm handling of animals', 'Diagnostic observation'],
    summary: 'Diagnoses and treats illnesses in companion animals, livestock, and wildlife.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
    reviewNotes: 'Split from veterinary-agricultural-scientist; updated horizon to 5.5 years.',
    sourceReferences: [{ title: 'VCI Minimum Standards of Veterinary Education', scope: 'PCB & 5.5-yr B.V.Sc. duration', verificationStatus: 'NEEDS_VERIFICATION' }],
  },
  {
    careerId: 'hospitality-manager',
    careerName: 'Hospitality Manager',
    primaryCluster: 'HOS',
    secondaryClusters: ['BUS'],
    riasecProfile: ['E', 'S'],
    reasoningRequirements: ['Verbal'],
    workSettings: ['PEOPLE_FACING_INDOORS'],
    // workValues intentionally unavailable pending expert review
    educationPrerequisites: {
      typicalStreams: ['Any stream (Commerce, Arts, Science)'],
      alternativePathways: ['BHM / B.Sc. Hospitality & Hotel Administration', '1–2 year hospitality operations diploma'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '3–4 years BHM or 1–2 year diploma',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Guest experience operations', 'Team supervision', 'Budgeting & service quality'],
    summary: 'Oversees hotel, resort, and hospitality guest operations and service teams.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
    reviewNotes: 'Split from hospitality-sports-manager; workValues kept unavailable pending expert review.',
  },
  {
    careerId: 'event-manager',
    careerName: 'Event Manager',
    primaryCluster: 'HOS',
    secondaryClusters: ['BUS', 'CRE'],
    riasecProfile: ['E', 'A', 'S'],
    reasoningRequirements: ['Verbal'],
    workSettings: ['PEOPLE_FACING_INDOORS', 'OUTDOOR_OR_MOBILE'],
    // workValues intentionally unavailable pending expert review
    educationPrerequisites: {
      typicalStreams: ['Any stream (Arts, Commerce, Science)'],
      alternativePathways: ['BBA Event Management', 'Mass Communication + event internships'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '1–3 years (diploma or BBA + portfolio)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Vendor & logistics coordination', 'Client communication', 'Live schedule execution'],
    summary: 'Plans and executes conferences, cultural festivals, weddings, and live brand events.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
    reviewNotes: 'Split from hospitality-sports-manager; workValues kept unavailable pending expert review.',
  },
  {
    careerId: 'sports-manager',
    careerName: 'Sports Manager',
    primaryCluster: 'HOS',
    secondaryClusters: ['BUS'],
    riasecProfile: ['E', 'S', 'R'],
    reasoningRequirements: ['Verbal', 'Numerical'],
    workSettings: ['PEOPLE_FACING_INDOORS', 'OUTDOOR_OR_MOBILE'],
    // workValues intentionally unavailable pending expert review
    educationPrerequisites: {
      typicalStreams: ['Any stream (Commerce, Arts, Science)'],
      alternativePathways: ['BBA/MBA Sports Management', 'B.P.Ed. + sports administration'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '3–4 years bachelor\'s (or + 2-year sports management master\'s)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['League & facility operations', 'Sponsorship & marketing', 'Team coordination'],
    summary: 'Manages sports teams, athletic events, sponsorships, and sports facilities.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
    reviewNotes: 'Split from hospitality-sports-manager; workValues kept unavailable pending expert review.',
  },
  {
    careerId: 'electrical-technician',
    careerName: 'Electrical Technician',
    primaryCluster: 'TRD',
    secondaryClusters: ['ENG'],
    riasecProfile: ['R', 'C'],
    reasoningRequirements: ['Abstract and spatial', 'Numerical'],
    workSettings: ['HANDS_ON_WORKPLACE'],
    workValues: ['SECURITY', 'WORK_LIFE_BALANCE'],
    educationPrerequisites: {
      typicalStreams: ['Class 10 / 12 (Vocational or Science)'],
      alternativePathways: ['ITI Electrician Trade (1–2 years)', 'Polytechnic Diploma in Electrical Engineering'],
    },
    trainingHorizon: 'UP_TO_1_YEAR',
    typicalTrainingDuration: '1–2 years ITI / NCVT certification',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Circuit troubleshooting', 'Electrical safety standards', 'Testing & wiring tools'],
    summary: 'Installs, inspects, and repairs electrical wiring, panels, and industrial equipment.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
    reviewNotes: 'Split from skilled-trades-aviation-tech.',
  },
  {
    careerId: 'aviation-maintenance-engineer',
    careerName: 'Aviation Maintenance Engineer',
    primaryCluster: 'TRD',
    secondaryClusters: ['ENG'],
    riasecProfile: ['R', 'C', 'I'],
    reasoningRequirements: ['Abstract and spatial', 'Numerical'],
    workSettings: ['HANDS_ON_WORKPLACE'],
    workValues: ['SECURITY', 'LEARNING_CHALLENGE'],
    educationPrerequisites: {
      typicalStreams: ['Science (Physics, Chemistry, Mathematics)'],
      mandatorySubjects: ['Physics', 'Mathematics'],
      mandatoryQualificationNote: 'DGCA CAR-147 Aircraft Maintenance Engineering (AME) typically requires Class 12 with Physics, Chemistry, and Mathematics (or 3-year engineering diploma).',
      alternativePathways: ['3-year Diploma in Mechanical/Electrical/Aeronautical Engineering -> AME'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '2–3 years DGCA-approved AME training + licensing exams & practical experience',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Precision inspection checklists', 'Aircraft systems & avionics', 'Regulatory compliance'],
    summary: 'Inspects, maintains, and certifies aircraft airframes, engines, and avionics systems.',
    metadataReviewStatus: 'PROTOTYPE_ACTIVE',
    reviewNotes: 'Split from skilled-trades-aviation-tech; added PCM & DGCA CAR-147 note.',
    sourceReferences: [{ title: 'DGCA CAR-147 Basic Training Requirements', scope: 'PCM & licensing duration', verificationStatus: 'NEEDS_VERIFICATION' }],
  },

  // ── Proposed Candidate Records (23 PENDING_EXPERT_REVIEW) ─────────────────────────────
  // Note: Excluded from normal student recommendations until metadataReviewStatus === 'APPROVED'.
  {
    careerId: 'civil-structural-engineer',
    careerName: 'Civil / Structural Engineer',
    primaryCluster: 'ENG',
    secondaryClusters: ['TRD'],
    riasecProfile: ['R', 'I', 'C'],
    reasoningRequirements: ['Numerical', 'Abstract and spatial'],
    workSettings: ['HANDS_ON_WORKPLACE', 'OUTDOOR_OR_MOBILE'],
    educationPrerequisites: {
      typicalStreams: ['Science (PCM)'],
      mandatorySubjects: ['Physics', 'Mathematics'],
      alternativePathways: ['3-year Diploma in Civil Engineering -> Lateral Entry B.Tech'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '4 years (B.E./B.Tech)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Structural mechanics', 'AutoCAD / BIM', 'Site surveying'],
    summary: 'Designs and supervises construction of buildings, bridges, roads, and water infrastructure.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for ENG: verify RIASEC profile and workValues.',
  },
  {
    careerId: 'electronics-embedded-engineer',
    careerName: 'Electronics & Embedded Systems Engineer',
    primaryCluster: 'ENG',
    secondaryClusters: ['TEC'],
    riasecProfile: ['R', 'I'],
    reasoningRequirements: ['Numerical', 'Abstract and spatial'],
    workSettings: ['HANDS_ON_WORKPLACE', 'DESK_BASED'],
    educationPrerequisites: {
      typicalStreams: ['Science (PCM)'],
      mandatorySubjects: ['Physics', 'Mathematics'],
      alternativePathways: ['Diploma in Electronics -> B.Tech ECE'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '4 years (B.E./B.Tech ECE/EEE)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Circuit design', 'Microcontrollers & C/C++', 'Hardware debugging'],
    summary: 'Develops electronic circuits, sensors, robotics hardware, and embedded firmware.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for ENG: verify RIASEC profile and workValues.',
  },
  {
    careerId: 'chemical-process-engineer',
    careerName: 'Chemical / Process Engineer',
    primaryCluster: 'ENG',
    secondaryClusters: ['SCI'],
    riasecProfile: ['I', 'R'],
    reasoningRequirements: ['Numerical', 'Abstract and spatial'],
    workSettings: ['HANDS_ON_WORKPLACE', 'DESK_BASED'],
    educationPrerequisites: {
      typicalStreams: ['Science (PCM)'],
      mandatorySubjects: ['Physics', 'Chemistry', 'Mathematics'],
      alternativePathways: ['B.Sc. Chemistry -> Industrial process roles'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '4 years (B.E./B.Tech Chemical Engineering)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Thermodynamics & mass balance', 'Process safety', 'Lab & plant instrumentation'],
    summary: 'Designs chemical manufacturing, clean energy, and materials processing systems.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for ENG: verify workValues and Chemistry mandatory status.',
  },
  {
    careerId: 'marketing-brand-strategist',
    careerName: 'Marketing & Brand Strategist',
    primaryCluster: 'BUS',
    secondaryClusters: ['CRE'],
    riasecProfile: ['E', 'A', 'S'],
    reasoningRequirements: ['Verbal'],
    workSettings: ['DESK_BASED', 'PEOPLE_FACING_INDOORS'],
    educationPrerequisites: {
      typicalStreams: ['Any stream (Commerce, Arts, Science)'],
      alternativePathways: ['BBA / BMS / B.Com + digital marketing portfolio'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '3–4 years bachelor\'s (or + MBA)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Consumer research', 'Brand storytelling', 'Campaign analytics'],
    summary: 'Shapes brand positioning, audience campaigns, and market growth strategies.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for BUS: verify RIASEC & workValues.',
  },
  {
    careerId: 'hr-talent-specialist',
    careerName: 'Human Resources & Talent Specialist',
    primaryCluster: 'BUS',
    secondaryClusters: ['EDU'],
    riasecProfile: ['S', 'E', 'C'],
    reasoningRequirements: ['Verbal'],
    workSettings: ['PEOPLE_FACING_INDOORS', 'DESK_BASED'],
    educationPrerequisites: {
      typicalStreams: ['Any stream (Commerce, Humanities, Science)'],
      alternativePathways: ['BBA/B.A. Psychology + MBA HR / PGDM'],
    },
    trainingHorizon: 'ABOUT_5_TO_6_YEARS',
    typicalTrainingDuration: '3-year bachelor\'s + 2-year MBA/PGDM in HR',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Interviewing & people operations', 'Conflict resolution', 'Workforce planning'],
    summary: 'Recruits talent, supports employee development, and shapes workplace culture.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for BUS: verify RIASEC & workValues.',
  },
  {
    careerId: 'operations-supply-chain-analyst',
    careerName: 'Operations & Supply Chain Analyst',
    primaryCluster: 'BUS',
    secondaryClusters: ['TRD'],
    riasecProfile: ['C', 'E', 'R'],
    reasoningRequirements: ['Numerical', 'Abstract and spatial'],
    workSettings: ['DESK_BASED', 'HANDS_ON_WORKPLACE'],
    educationPrerequisites: {
      typicalStreams: ['Commerce', 'Science (Maths)', 'Engineering / Management'],
      alternativePathways: ['BBA Logistics / B.Tech + Operations Analytics'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '3–4 years undergraduate degree',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Inventory & logistics modeling', 'Process optimization', 'Excel & ERP tools'],
    summary: 'Coordinates procurement, inventory, and distribution networks efficiently.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for BUS: verify RIASEC & workValues.',
  },
  {
    careerId: 'civil-services-officer',
    careerName: 'Civil Services / Public Administration Officer',
    primaryCluster: 'LAW',
    secondaryClusters: ['EDU'],
    riasecProfile: ['E', 'S', 'C'],
    reasoningRequirements: ['Verbal'],
    workSettings: ['PEOPLE_FACING_INDOORS', 'OUTDOOR_OR_MOBILE'],
    educationPrerequisites: {
      typicalStreams: ['Any stream (Humanities, Science, Commerce)'],
      alternativePathways: ['Any recognized bachelor\'s degree + UPSC / State PSC examinations'],
    },
    trainingHorizon: 'ABOUT_5_TO_6_YEARS',
    typicalTrainingDuration: '3–4 year bachelor\'s + competitive exam preparation & academy training',
    jurisdictionContext: 'India',
    skillsToDevelop: ['Public administration', 'Analytical writing', 'Ethical decision-making'],
    summary: 'Leads public administration, civic governance, and policy execution at district or national levels.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for LAW: verify competitive exam timeline & workValues.',
  },
  {
    careerId: 'defence-officer',
    careerName: 'Defence Officer',
    primaryCluster: 'LAW',
    secondaryClusters: ['TRD'],
    riasecProfile: ['R', 'E', 'S'],
    reasoningRequirements: ['Abstract and spatial', 'Verbal'],
    workSettings: ['OUTDOOR_OR_MOBILE', 'HANDS_ON_WORKPLACE'],
    educationPrerequisites: {
      typicalStreams: ['Science (PCM for Air Force/Navy NDA)', 'Any stream for Army NDA / CDS'],
      alternativePathways: ['NDA after Class 12', 'CDS / AFCAT / Technical Entry after graduation'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '3–4 years academy training (NDA/IMA/OTA/AFA/INA)',
    jurisdictionContext: 'India',
    skillsToDevelop: ['Team leadership', 'Physical fitness & resilience', 'Tactical decision-making'],
    summary: 'Leads armed forces personnel, operations, and national defence missions.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for LAW: verify NDA/CDS stream & medical/age rules.',
    sourceReferences: [{ title: 'UPSC NDA / CDS Notification', scope: 'Stream & medical eligibility', verificationStatus: 'NEEDS_VERIFICATION' }],
  },
  {
    careerId: 'public-policy-governance-researcher',
    careerName: 'Public Policy & Governance Researcher',
    primaryCluster: 'LAW',
    secondaryClusters: ['SCI'],
    riasecProfile: ['I', 'S', 'E'],
    reasoningRequirements: ['Verbal', 'Numerical'],
    workSettings: ['DESK_BASED'],
    educationPrerequisites: {
      typicalStreams: ['Humanities / Economics / Law / Science'],
      alternativePathways: ['Bachelor\'s + M.A. Public Policy / Development Studies'],
    },
    trainingHorizon: 'ABOUT_5_TO_6_YEARS',
    typicalTrainingDuration: '5 years (Bachelor\'s + Master\'s)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Qualitative & quantitative research', 'Policy evaluation', 'Academic writing'],
    summary: 'Conducts empirical research on governance, legal frameworks, and socio-economic outcomes.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for LAW: verify overlap with public-policy-analyst.',
  },
  {
    careerId: 'clinical-counselling-psychologist',
    careerName: 'Clinical / Counselling Psychologist',
    primaryCluster: 'EDU',
    secondaryClusters: ['HLT'],
    riasecProfile: ['S', 'I'],
    reasoningRequirements: ['Verbal'],
    workSettings: ['PEOPLE_FACING_INDOORS'],
    educationPrerequisites: {
      typicalStreams: ['Humanities / Science (Psychology)'],
      alternativePathways: ['B.A./B.Sc. Psychology + M.A./M.Sc. + RCI-approved M.Phil/clinical training'],
    },
    trainingHorizon: 'SEVEN_OR_MORE_YEARS',
    typicalTrainingDuration: '5–7 years (including RCI clinical licensing where applicable)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Psychological assessment', 'Therapeutic communication', 'Ethical confidentiality'],
    summary: 'Assesses and supports mental health, emotional resilience, and behavioral wellbeing.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for EDU: verify updated RCI clinical licensing duration in India.',
    sourceReferences: [{ title: 'RCI Clinical Psychology Guidelines', scope: 'Licensing pathway', verificationStatus: 'NEEDS_VERIFICATION' }],
  },
  {
    careerId: 'social-worker-community-specialist',
    careerName: 'Social Worker / Community Development Specialist',
    primaryCluster: 'EDU',
    secondaryClusters: ['LAW'],
    riasecProfile: ['S', 'E'],
    reasoningRequirements: ['Verbal'],
    workSettings: ['PEOPLE_FACING_INDOORS', 'OUTDOOR_OR_MOBILE'],
    educationPrerequisites: {
      typicalStreams: ['Any stream (Humanities, Commerce, Science)'],
      alternativePathways: ['BSW / B.A. Social Sciences -> MSW'],
    },
    trainingHorizon: 'ABOUT_5_TO_6_YEARS',
    typicalTrainingDuration: '3–5 years (BSW or Bachelor\'s + MSW)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Community mobilization', 'Program coordination', 'Empathy & advocacy'],
    summary: 'Works with NGOs, schools, and communities to expand access to welfare, health, and education.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for EDU: verify RIASEC & workValues.',
  },
  {
    careerId: 'corporate-trainer-instructional-designer',
    careerName: 'Corporate Trainer / Instructional Designer',
    primaryCluster: 'EDU',
    secondaryClusters: ['TEC', 'CRE'],
    riasecProfile: ['S', 'A', 'C'],
    reasoningRequirements: ['Verbal'],
    workSettings: ['DESK_BASED', 'PEOPLE_FACING_INDOORS'],
    educationPrerequisites: {
      typicalStreams: ['Any stream'],
      alternativePathways: ['Bachelor\'s degree + L&D / Instructional Design portfolio'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '3–4 years bachelor\'s + domain facilitation experience',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Curriculum design', 'Workshop facilitation', 'E-learning authoring tools'],
    summary: 'Designs engaging training programs, digital courses, and workplace learning experiences.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for EDU: verify RIASEC & workValues.',
  },
  {
    careerId: 'statistician-quantitative-researcher',
    careerName: 'Statistician / Quantitative Researcher',
    primaryCluster: 'SCI',
    secondaryClusters: ['TEC'],
    riasecProfile: ['I', 'C'],
    reasoningRequirements: ['Numerical', 'Abstract and spatial'],
    workSettings: ['DESK_BASED'],
    educationPrerequisites: {
      typicalStreams: ['Science / Commerce with Mathematics or Statistics'],
      mandatorySubjects: ['Mathematics'],
      alternativePathways: ['B.Stat / B.Sc. Statistics -> M.Stat / M.Sc. Statistics'],
    },
    trainingHorizon: 'ABOUT_5_TO_6_YEARS',
    typicalTrainingDuration: '5 years (Bachelor\'s + Master\'s in Statistics/Mathematics)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Probability & inference', 'R / Python statistical computing', 'Experimental design'],
    summary: 'Builds mathematical and statistical models to analyze uncertainty across science, health, and finance.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for SCI: verify Maths mandatory requirement & workValues.',
  },
  {
    careerId: 'biotechnologist-life-sciences',
    careerName: 'Biotechnologist / Life Sciences Researcher',
    primaryCluster: 'SCI',
    secondaryClusters: ['HLT'],
    riasecProfile: ['I', 'R'],
    reasoningRequirements: ['Numerical', 'Verbal'],
    workSettings: ['HANDS_ON_WORKPLACE', 'DESK_BASED'],
    educationPrerequisites: {
      typicalStreams: ['Science (PCB / PCM)'],
      mandatorySubjects: ['Biology or Chemistry'],
      alternativePathways: ['B.Sc. / B.Tech Biotechnology -> M.Sc. / PhD'],
    },
    trainingHorizon: 'ABOUT_5_TO_6_YEARS',
    typicalTrainingDuration: '4–6 years (B.Tech/B.Sc. + M.Sc.)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Molecular biology lab techniques', 'Bioinformatics', 'Research documentation'],
    summary: 'Applies biological systems and lab research to develop diagnostics, vaccines, and bio-products.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for SCI: verify PCM vs PCB B.Tech Biotech eligibility.',
  },
  {
    careerId: 'environmental-climate-scientist',
    careerName: 'Environmental / Climate Scientist',
    primaryCluster: 'SCI',
    secondaryClusters: ['AGR'],
    riasecProfile: ['I', 'R'],
    reasoningRequirements: ['Numerical', 'Verbal'],
    workSettings: ['OUTDOOR_OR_MOBILE', 'DESK_BASED'],
    educationPrerequisites: {
      typicalStreams: ['Science (PCM / PCB)'],
      alternativePathways: ['B.Sc. Environmental Science / Earth Sciences -> M.Sc.'],
    },
    trainingHorizon: 'ABOUT_5_TO_6_YEARS',
    typicalTrainingDuration: '5 years (B.Sc. + M.Sc.)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Environmental sampling', 'GIS & climate data analysis', 'Sustainability reporting'],
    summary: 'Studies ecosystems, pollution, and climate patterns to guide environmental protection.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for SCI: verify RIASEC & workValues.',
  },
  {
    careerId: 'food-technologist',
    careerName: 'Food Technologist / Quality & Safety Specialist',
    primaryCluster: 'AGR',
    secondaryClusters: ['SCI'],
    riasecProfile: ['I', 'C', 'R'],
    reasoningRequirements: ['Numerical', 'Verbal'],
    workSettings: ['HANDS_ON_WORKPLACE', 'DESK_BASED'],
    educationPrerequisites: {
      typicalStreams: ['Science (PCB / PCM)'],
      alternativePathways: ['B.Tech / B.Sc. Food Technology', 'FSSAI quality & safety certifications'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '3–4 years (B.Sc. / B.Tech Food Technology)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Food microbiology & chemistry', 'Quality assurance standards', 'Process hygiene'],
    summary: 'Develops safe, nutritious food products and oversees food quality testing and compliance.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for AGR: verify PCM/PCB eligibility & workValues.',
  },
  {
    careerId: 'forestry-wildlife-officer',
    careerName: 'Forestry & Wildlife Conservation Officer',
    primaryCluster: 'AGR',
    secondaryClusters: ['LAW'],
    riasecProfile: ['R', 'I'],
    reasoningRequirements: ['Verbal', 'Numerical'],
    workSettings: ['OUTDOOR_OR_MOBILE'],
    educationPrerequisites: {
      typicalStreams: ['Science (PCB / PCM / Forestry)'],
      alternativePathways: ['B.Sc. Forestry / Wildlife Biology -> State Forest Service / IFS'],
    },
    trainingHorizon: 'ABOUT_5_TO_6_YEARS',
    typicalTrainingDuration: '4-year bachelor\'s + competitive forest service exam & academy training',
    jurisdictionContext: 'India',
    skillsToDevelop: ['Ecology & biodiversity monitoring', 'Field navigation', 'Conservation law'],
    summary: 'Protects forests, wildlife habitats, and biodiversity through field conservation and management.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for AGR: verify IFS/State Forest Service eligibility.',
  },
  {
    careerId: 'culinary-arts-chef',
    careerName: 'Culinary Arts / Executive Chef',
    primaryCluster: 'HOS',
    secondaryClusters: ['CRE'],
    riasecProfile: ['R', 'A', 'E'],
    reasoningRequirements: ['Verbal'],
    workSettings: ['HANDS_ON_WORKPLACE'],
    educationPrerequisites: {
      typicalStreams: ['Any stream'],
      alternativePathways: ['IHM Culinary Arts Diploma (1–1.5 yrs)', 'BHM / Culinary degree (3–4 yrs)'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '1–4 years (diploma or degree + kitchen apprenticeship)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Culinary technique & food safety', 'Menu creativity', 'High-pace kitchen coordination'],
    summary: 'Creates menus, leads kitchen teams, and crafts culinary experiences in hotels and restaurants.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for HOS: verify RIASEC & workValues.',
  },
  {
    careerId: 'sports-coach-fitness-specialist',
    careerName: 'Sports Coach / Exercise & Fitness Specialist',
    primaryCluster: 'HOS',
    secondaryClusters: ['EDU'],
    riasecProfile: ['S', 'R', 'E'],
    reasoningRequirements: ['Verbal'],
    workSettings: ['OUTDOOR_OR_MOBILE', 'HANDS_ON_WORKPLACE'],
    educationPrerequisites: {
      typicalStreams: ['Any stream (Physical Education / Science helpful)'],
      alternativePathways: ['B.P.Ed. / B.Sc. Sports Science', 'SAI / accredited coaching certifications'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '1–4 years depending on coaching diploma vs. B.P.Ed.',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Athletic conditioning', 'Coaching communication', 'Injury prevention basics'],
    summary: 'Trains athletes and clients in physical conditioning, sport technique, and healthy habits.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for HOS: verify RIASEC & workValues.',
  },
  {
    careerId: 'travel-tourism-aviation-hospitality',
    careerName: 'Travel, Tourism & Aviation Hospitality Specialist',
    primaryCluster: 'HOS',
    secondaryClusters: ['BUS'],
    riasecProfile: ['E', 'S', 'C'],
    reasoningRequirements: ['Verbal'],
    workSettings: ['PEOPLE_FACING_INDOORS', 'OUTDOOR_OR_MOBILE'],
    educationPrerequisites: {
      typicalStreams: ['Any stream'],
      alternativePathways: ['BTTM (Travel & Tourism Management)', 'Airline cabin crew / hospitality diploma'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '1–3 years (diploma or BTTM)',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Customer service & cultural fluency', 'Itinerary & travel operations', 'Calm communication'],
    summary: 'Coordinates travel experiences, airline passenger care, and tourism operations.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for HOS: verify RIASEC & workValues.',
  },
  {
    careerId: 'commercial-pilot',
    careerName: 'Commercial Pilot',
    primaryCluster: 'TRD',
    secondaryClusters: [],
    riasecProfile: ['R', 'C', 'I'],
    reasoningRequirements: ['Numerical', 'Abstract and spatial'],
    workSettings: ['OUTDOOR_OR_MOBILE', 'HANDS_ON_WORKPLACE'],
    educationPrerequisites: {
      typicalStreams: ['Science (Physics & Mathematics)'],
      mandatorySubjects: ['Physics', 'Mathematics'],
      mandatoryQualificationNote: 'DGCA Commercial Pilot Licence (CPL) requires Class 12 Physics and Mathematics, Class 1 Medical clearance, and certified flight hours.',
      alternativePathways: ['NIOS Physics & Mathematics bridge for non-PCM students -> DGCA flying school'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '2–3 years flight training + DGCA exams',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Spatial orientation & instrument reading', 'Checklist discipline', 'Calm decision-making under pressure'],
    summary: 'Operates commercial aircraft safely across domestic and international routes.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for TRD: verify DGCA CPL medical, age & flying hour rules.',
    sourceReferences: [{ title: 'DGCA CPL Eligibility Rules', scope: 'PCM, Class 1 Medical, 200 flight hours', verificationStatus: 'NEEDS_VERIFICATION' }],
  },
  {
    careerId: 'industrial-electrician-mechatronics',
    careerName: 'Industrial Electrician / Mechatronics Technician',
    primaryCluster: 'TRD',
    secondaryClusters: ['ENG'],
    riasecProfile: ['R', 'C'],
    reasoningRequirements: ['Abstract and spatial', 'Numerical'],
    workSettings: ['HANDS_ON_WORKPLACE'],
    educationPrerequisites: {
      typicalStreams: ['Class 10 / 12 (Vocational or Science)'],
      alternativePathways: ['ITI Electrician / Electronics Mechanic (1–2 yrs)', 'Polytechnic Mechatronics Diploma'],
    },
    trainingHorizon: 'UP_TO_1_YEAR',
    typicalTrainingDuration: '1–2 years ITI / vocational apprenticeship',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['PLC & motor controls', 'Safety diagnostics', 'Mechanical-electrical integration'],
    summary: 'Maintains automated factory machinery, sensors, and industrial power systems.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for TRD: verify distinction from electrical-technician.',
  },
  {
    careerId: 'construction-logistics-supervisor',
    careerName: 'Construction & Logistics Operations Supervisor',
    primaryCluster: 'TRD',
    secondaryClusters: ['BUS'],
    riasecProfile: ['R', 'E', 'C'],
    reasoningRequirements: ['Numerical', 'Abstract and spatial'],
    workSettings: ['OUTDOOR_OR_MOBILE', 'HANDS_ON_WORKPLACE'],
    educationPrerequisites: {
      typicalStreams: ['Class 12 / Diploma in Civil or Logistics'],
      alternativePathways: ['Polytechnic Diploma + site apprenticeship', 'BBA Logistics & Supply Chain'],
    },
    trainingHorizon: 'ABOUT_3_TO_4_YEARS',
    typicalTrainingDuration: '2–3 years diploma or bachelor\'s',
    jurisdictionContext: 'India / International',
    skillsToDevelop: ['Site scheduling & safety', 'Crew coordination', 'Material & fleet tracking'],
    summary: 'Supervises field crews, materials, and schedules across construction sites and transport hubs.',
    metadataReviewStatus: 'PENDING_EXPERT_REVIEW',
    reviewNotes: 'Candidate expansion for TRD: verify RIASEC & workValues.',
  },
];

export function getPrototypeActiveCareers(catalog: CareerMetadataEntry[] = CCA30_CAREER_METADATA): CareerMetadataEntry[] {
  return catalog.filter((c) => c.metadataReviewStatus === 'PROTOTYPE_ACTIVE');
}

export function getExpertApprovedCareers(catalog: CareerMetadataEntry[] = CCA30_CAREER_METADATA): CareerMetadataEntry[] {
  return catalog.filter((c) => c.metadataReviewStatus === 'EXPERT_APPROVED');
}

export function getEligibleRecommendationCareers(catalog: CareerMetadataEntry[] = CCA30_CAREER_METADATA): CareerMetadataEntry[] {
  return catalog.filter(
    (c) => c.metadataReviewStatus === 'PROTOTYPE_ACTIVE' || c.metadataReviewStatus === 'EXPERT_APPROVED'
  );
}

export function getPendingReviewCareers(catalog: CareerMetadataEntry[] = CCA30_CAREER_METADATA): CareerMetadataEntry[] {
  return catalog.filter((c) => c.metadataReviewStatus === 'PENDING_EXPERT_REVIEW');
}

export function validateCareerCatalogue(
  catalog: CareerMetadataEntry[] = CCA30_CAREER_METADATA
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const seenIds = new Set<string>();

  for (const entry of catalog) {
    if (seenIds.has(entry.careerId)) {
      errors.push(`Duplicate careerId: ${entry.careerId}`);
    }
    seenIds.add(entry.careerId);

    const parsed = CareerMetadataEntrySchema.safeParse(entry);
    if (!parsed.success) {
      errors.push(`Schema validation failed for ${entry.careerId}: ${parsed.error.issues.map((i) => i.message).join('; ')}`);
    }

    if (entry.secondaryClusters.includes(entry.primaryCluster)) {
      errors.push(`Career ${entry.careerId} lists primaryCluster ${entry.primaryCluster} in secondaryClusters`);
    }
    if (new Set(entry.secondaryClusters).size !== entry.secondaryClusters.length) {
      errors.push(`Career ${entry.careerId} has duplicate secondaryClusters`);
    }
    if (normalizeWorkSettings(entry).length === 0) {
      errors.push(`Career ${entry.careerId} has no workSettings`);
    }
    if (entry.educationPrerequisites.mandatorySubjects && entry.educationPrerequisites.mandatorySubjects.length > 0) {
      if (
        (entry.metadataReviewStatus === 'PROTOTYPE_ACTIVE' || entry.metadataReviewStatus === 'EXPERT_APPROVED') &&
        !entry.educationPrerequisites.mandatoryQualificationNote
      ) {
        errors.push(`Active/approved career ${entry.careerId} with mandatorySubjects must include mandatoryQualificationNote`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
