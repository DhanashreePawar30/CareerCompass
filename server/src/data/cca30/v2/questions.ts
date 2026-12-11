/**
 * CareerCompass CCA30 v2 – Authoritative Machine-Readable Question Bank
 * Source: CareerCompass CCA30 v2 – Proposed Question Bank.pdf
 * Version: CCA30_V2
 *
 * IMPORTANT:
 * - Wording, options, and instructions are reproduced verbatim from the PDF.
 * - Internal scoring codes and Aptitude correctOptionId are stored server-side only
 *   and MUST be stripped before sending questions to participants.
 */

export const CCA30_V2_VERSION = 'CCA30_V2' as const;

export type RiasecCode = 'R' | 'I' | 'A' | 'S' | 'E' | 'C';
export type ClusterCode =
  | 'HLT'
  | 'TEC'
  | 'ENG'
  | 'BUS'
  | 'LAW'
  | 'EDU'
  | 'CRE'
  | 'SCI'
  | 'AGR'
  | 'HOS'
  | 'TRD';

export type RatingValue = 'LIKE_A_LOT' | 'ITS_OKAY' | 'NOT_FOR_ME' | 'HAVENT_TRIED';

export type WorkValueCode =
  | 'SECURITY'
  | 'EARNINGS'
  | 'IMPACT'
  | 'CREATIVITY'
  | 'STATUS_LEADERSHIP'
  | 'LEARNING_CHALLENGE'
  | 'WORK_LIFE_BALANCE';

export type WorkSettingCode =
  | 'DESK_BASED'
  | 'PEOPLE_FACING_INDOORS'
  | 'HANDS_ON_WORKPLACE'
  | 'OUTDOOR_OR_MOBILE';

export type TrainingHorizonCode =
  | 'UP_TO_1_YEAR'
  | 'ABOUT_3_TO_4_YEARS'
  | 'ABOUT_5_TO_6_YEARS'
  | 'SEVEN_OR_MORE_YEARS'
  | 'UNDECIDED';

export type AptitudeArea = 'Numerical' | 'Verbal' | 'Abstract and spatial';

export type Cca30SectionId = 'A' | 'B' | 'C' | 'D';

export type Cca30ResponseFormat =
  | 'single_choice'
  | 'rating_grid_6'
  | 'select_two'
  | 'select_all_with_exclusive'
  | 'select_up_to_two_with_exclusive'
  | 'aptitude_mcq';

export interface Cca30Option {
  /** Stable internal option ID (independent of display letter after shuffling). */
  optionId: string;
  /** Original display letter from PDF (A..L or a..f). */
  defaultLetter: string;
  text: string;
  /** Internal scoring code (never exposed to participant APIs). */
  scoringCode: string;
  isExclusive?: boolean;
}

export interface Cca30GridActivity {
  activityId: string;
  defaultLetter: string;
  text: string;
  riasecCode: RiasecCode;
}

export interface Cca30Question {
  questionId: string;
  orderIndex: number;
  section: Cca30SectionId;
  sectionTitle: string;
  sectionInstructions: string;
  prompt: string;
  format: Cca30ResponseFormat;
  options?: Cca30Option[];
  activities?: Cca30GridActivity[];
  /** Server-side only for Q18–Q27. */
  correctOptionId?: string;
  aptitudeArea?: AptitudeArea;
  shuffleable: boolean;
}

export const SECTION_METADATA: Record<Cca30SectionId, { title: string; instructions: string }> = {
  A: {
    title: 'Section A – What you enjoy doing',
    instructions:
      'There are no right or wrong answers. Think about what you would enjoy, not what earns more money or sounds impressive.',
  },
  B: {
    title: 'Section B – Fields that attract you',
    instructions:
      'These questions are about subjects and fields. Answer based on your real interest and what you have actually done.',
  },
  C: {
    title: 'Section C – Reasoning',
    instructions:
      'Each question has one correct answer. The questions go from easy to hard, so do not worry if some feel tricky. You may use rough paper but no calculator. These questions look at how you reason; they are not a school exam.',
  },
  D: {
    title: 'Section D – Work values and practical preferences',
    instructions: 'Choose what is true for you, not what sounds best.',
  },
};

export const RATING_GRID_INSTRUCTIONS =
  'For each activity choose one answer: Like it a lot · It\'s okay · Not for me · Haven\'t tried it / not sure. Choose "Haven\'t tried it" when you have never done it, and do not guess.';

const FIELD_CLUSTER_BASE: Array<{ letter: string; code: ClusterCode }> = [
  { letter: 'A', code: 'HLT' },
  { letter: 'B', code: 'TEC' },
  { letter: 'C', code: 'ENG' },
  { letter: 'D', code: 'BUS' },
  { letter: 'E', code: 'LAW' },
  { letter: 'F', code: 'EDU' },
  { letter: 'G', code: 'CRE' },
  { letter: 'H', code: 'SCI' },
  { letter: 'I', code: 'AGR' },
  { letter: 'J', code: 'HOS' },
  { letter: 'K', code: 'TRD' },
];

function buildClusterOptions(qId: string, texts: string[], extra?: { letter: string; code: string; text: string; isExclusive: boolean }): Cca30Option[] {
  const opts: Cca30Option[] = FIELD_CLUSTER_BASE.map((item, idx) => ({
    optionId: `${qId}_${item.code}`,
    defaultLetter: item.letter,
    text: texts[idx],
    scoringCode: item.code,
  }));
  if (extra) {
    opts.push({
      optionId: `${qId}_${extra.code}`,
      defaultLetter: extra.letter,
      text: extra.text,
      scoringCode: extra.code,
      isExclusive: extra.isExclusive,
    });
  }
  return opts;
}

const RIASEC_CODES: RiasecCode[] = ['R', 'I', 'A', 'S', 'E', 'C'];
const LETTERS_UPPER = ['A', 'B', 'C', 'D', 'E', 'F'];
const LETTERS_LOWER = ['a', 'b', 'c', 'd', 'e', 'f'];

function buildRiasecOptions(qId: string, texts: [string, string, string, string, string, string]): Cca30Option[] {
  return RIASEC_CODES.map((code, idx) => ({
    optionId: `${qId}_${code}`,
    defaultLetter: LETTERS_UPPER[idx],
    text: texts[idx],
    scoringCode: code,
  }));
}

function buildRiasecActivities(qId: string, texts: [string, string, string, string, string, string]): Cca30GridActivity[] {
  return RIASEC_CODES.map((code, idx) => ({
    activityId: `${qId}_${code}`,
    defaultLetter: LETTERS_LOWER[idx],
    text: texts[idx],
    riasecCode: code,
  }));
}

export const CCA30_V2_QUESTIONS: Cca30Question[] = [
  // ── Section A: Q1–Q6 (Single-choice RIASEC) ─────────────────────────────────────────
  {
    questionId: 'Q1',
    orderIndex: 1,
    section: 'A',
    sectionTitle: SECTION_METADATA.A.title,
    sectionInstructions: SECTION_METADATA.A.instructions,
    prompt: 'You have a free weekend and no homework. What would you most likely choose to do?',
    format: 'single_choice',
    shuffleable: true,
    options: buildRiasecOptions('Q1', [
      'Fix, build or put together something (a bike, a gadget, a model, furniture).',
      'Find out how something works through a science video, a puzzle or a coding or maths challenge.',
      'Draw, design, write, make music or edit a video.',
      'Help a friend with a problem or teach someone something.',
      'Plan an event or start a small money-making idea, such as selling something.',
      'Organise your room, notes or files, or plan your week in detail.',
    ]),
  },
  {
    questionId: 'Q2',
    orderIndex: 2,
    section: 'A',
    sectionTitle: SECTION_METADATA.A.title,
    sectionInstructions: SECTION_METADATA.A.instructions,
    prompt: 'In a group project, which role would you most like to take?',
    format: 'single_choice',
    shuffleable: true,
    options: buildRiasecOptions('Q2', [
      'Build the model or handle the practical, hands-on part.',
      'Research the topic and analyse the information.',
      'Design the poster, slides or video and make it look great.',
      'Support teammates who are struggling and keep everyone included.',
      'Lead the team, decide the plan and present it.',
      'Track deadlines and money, and check that everything is correct.',
    ]),
  },
  {
    questionId: 'Q3',
    orderIndex: 3,
    section: 'A',
    sectionTitle: SECTION_METADATA.A.title,
    sectionInstructions: SECTION_METADATA.A.instructions,
    prompt: 'Which school or college club would you most enjoy joining?',
    format: 'single_choice',
    shuffleable: true,
    options: buildRiasecOptions('Q3', [
      'Workshop, robotics, outdoor or field-work club.',
      'Science, maths or coding club.',
      'Drama, music, art, photography or writing club.',
      'Volunteering or peer-tutoring club.',
      'Debate, student council or entrepreneurship club.',
      'Being the secretary or treasurer who manages records, accounts and schedules.',
    ]),
  },
  {
    questionId: 'Q4',
    orderIndex: 4,
    section: 'A',
    sectionTitle: SECTION_METADATA.A.title,
    sectionInstructions: SECTION_METADATA.A.instructions,
    prompt: 'Which problem would you most enjoy solving?',
    format: 'single_choice',
    shuffleable: true,
    options: buildRiasecOptions('Q4', [
      'A broken device, vehicle or machine that needs fixing.',
      'A puzzling pattern in data, or a question nobody has explained yet.',
      'Something dull or ugly that needs a fresh, creative redesign.',
      'Someone who is stressed or stuck and needs guidance.',
      'A small shop that is not getting customers and needs a plan to grow.',
      'A messy system of records, accounts or schedules that needs sorting out accurately.',
    ]),
  },
  {
    questionId: 'Q5',
    orderIndex: 5,
    section: 'A',
    sectionTitle: SECTION_METADATA.A.title,
    sectionInstructions: SECTION_METADATA.A.instructions,
    prompt: 'You can do a one-month part-time job or internship. Which would you pick?',
    format: 'single_choice',
    shuffleable: true,
    options: buildRiasecOptions('Q5', [
      'Assistant to a technician, workshop, farm, nursery or field site.',
      'Research or data assistant at a lab or company.',
      'Assistant at a design, media or content studio.',
      'Assistant at a school, clinic, care centre or NGO.',
      'Sales, marketing or event-organising assistant.',
      'Office, accounts, bank or administration assistant.',
    ]),
  },
  {
    questionId: 'Q6',
    orderIndex: 6,
    section: 'A',
    sectionTitle: SECTION_METADATA.A.title,
    sectionInstructions: SECTION_METADATA.A.instructions,
    prompt: 'Which would make you proudest?',
    format: 'single_choice',
    shuffleable: true,
    options: buildRiasecOptions('Q6', [
      'Being someone who can make or fix almost anything.',
      'Being the one who figures out hard problems.',
      'Being known for original, creative work.',
      'Being someone people trust for help and advice.',
      'Being a natural leader who gets things moving.',
      'Being so reliable and accurate that nothing slips through.',
    ]),
  },

  // ── Section A: Q7–Q12 (6-activity Rating Grids) ──────────────────────────────────────
  {
    questionId: 'Q7',
    orderIndex: 7,
    section: 'A',
    sectionTitle: SECTION_METADATA.A.title,
    sectionInstructions: RATING_GRID_INSTRUCTIONS,
    prompt: 'At school or college, how do you feel about…',
    format: 'rating_grid_6',
    shuffleable: true,
    activities: buildRiasecActivities('Q7', [
      'Doing lab experiments, workshop work or practical sessions with equipment.',
      'Solving difficult maths, science or logic problems.',
      'Creative assignments such as designing, storytelling or visual presentations.',
      'Explaining a topic to a classmate who is stuck.',
      'Presenting in front of the class or leading a group task.',
      'Keeping notes, files and submissions neat, accurate and on time.',
    ]),
  },
  {
    questionId: 'Q8',
    orderIndex: 8,
    section: 'A',
    sectionTitle: SECTION_METADATA.A.title,
    sectionInstructions: RATING_GRID_INSTRUCTIONS,
    prompt: 'In your free time at home, how do you feel about…',
    format: 'rating_grid_6',
    shuffleable: true,
    activities: buildRiasecActivities('Q8', [
      'Fixing, assembling, gardening or building things.',
      'Watching or reading to understand how the world, the body or technology works.',
      'Drawing, music, photography, fashion or making videos.',
      'Looking after family or friends and listening to their problems.',
      'Buying and selling things, or trying to convince people to try something.',
      'Planning budgets, sorting collections or keeping things in order.',
    ]),
  },
  {
    questionId: 'Q9',
    orderIndex: 9,
    section: 'A',
    sectionTitle: SECTION_METADATA.A.title,
    sectionInstructions: RATING_GRID_INSTRUCTIONS,
    prompt: 'Outside home, how do you feel about…',
    format: 'rating_grid_6',
    shuffleable: true,
    activities: buildRiasecActivities('Q9', [
      'Physically active outdoor work such as farming, trekking or field visits.',
      'Visiting a science centre, museum or lab and asking "how does this work?"',
      'Going to a design, art or music event and wondering how it was created.',
      'Volunteering with people, for example at an NGO, school or hospital.',
      'Joining a competition, start-up event or business fair.',
      'Handling the tickets, schedule and logistics for a trip or event.',
    ]),
  },
  {
    questionId: 'Q10',
    orderIndex: 10,
    section: 'A',
    sectionTitle: SECTION_METADATA.A.title,
    sectionInstructions: RATING_GRID_INSTRUCTIONS,
    prompt: 'Online and with technology, how do you feel about…',
    format: 'rating_grid_6',
    shuffleable: true,
    activities: buildRiasecActivities('Q10', [
      'Building or repairing hardware such as a computer, robot or electronics kit.',
      'Coding, analysing data or learning how apps and AI work.',
      'Designing graphics, editing videos or creating content.',
      'Helping or tutoring people in online communities.',
      'Running a page or channel, or promoting or selling something online.',
      'Using spreadsheets, forms or apps to organise information accurately.',
    ]),
  },
  {
    questionId: 'Q11',
    orderIndex: 11,
    section: 'A',
    sectionTitle: SECTION_METADATA.A.title,
    sectionInstructions: RATING_GRID_INSTRUCTIONS,
    prompt: 'When working with other people, how do you feel about…',
    format: 'rating_grid_6',
    shuffleable: true,
    activities: buildRiasecActivities('Q11', [
      'Teaming up to build or repair something physical.',
      'Debating ideas using facts and evidence to find the right answer.',
      'Brainstorming original ideas for a performance, design or campaign.',
      'Comforting or motivating someone who is upset.',
      'Convincing a group to follow your plan.',
      'Making the schedule and checking that everyone has done their part.',
    ]),
  },
  {
    questionId: 'Q12',
    orderIndex: 12,
    section: 'A',
    sectionTitle: SECTION_METADATA.A.title,
    sectionInstructions: RATING_GRID_INSTRUCTIONS,
    prompt: 'Imagine spending a day watching each of these people at work. How would you feel about…',
    format: 'rating_grid_6',
    shuffleable: true,
    activities: buildRiasecActivities('Q12', [
      'A technician, electrician, pilot or chef.',
      'A scientist, researcher or doctor finding answers.',
      'A designer, filmmaker or artist creating something.',
      'A teacher, nurse or counsellor helping people.',
      'An entrepreneur or manager making business decisions.',
      'An accountant, banker or administrator keeping systems accurate.',
    ]),
  },

  // ── Section B: Q13–Q17 (11 Career Clusters) ──────────────────────────────────────────
  {
    questionId: 'Q13',
    orderIndex: 13,
    section: 'B',
    sectionTitle: SECTION_METADATA.B.title,
    sectionInstructions: SECTION_METADATA.B.instructions,
    prompt: 'Which TWO subjects or topics would you happily read or learn about even without exams? (Select exactly two.)',
    format: 'select_two',
    shuffleable: true,
    options: buildClusterOptions('Q13', [
      'Biology, health and the human body.',
      'Computers, coding, AI and apps.',
      'Engineering, electronics, robotics and how machines are designed.',
      'Money, business, markets and starting a company.',
      'Law, politics, history and how governments work.',
      'Psychology, teaching and how people learn and behave.',
      'Art, design, media, writing and communication.',
      'Maths, physics, chemistry and scientific discoveries.',
      'Nature, farming, animals, climate and food.',
      'Travel, sports, cooking, events and hospitality.',
      'Construction, vehicles, transport and skilled hands-on trades.',
    ]),
  },
  {
    questionId: 'Q14',
    orderIndex: 14,
    section: 'B',
    sectionTitle: SECTION_METADATA.B.title,
    sectionInstructions: SECTION_METADATA.B.instructions,
    prompt: 'Imagine you can spend one afternoon learning from an expert. Which TWO would you choose? (Select exactly two.)',
    format: 'select_two',
    shuffleable: true,
    options: buildClusterOptions('Q14', [
      'A doctor or scientist developing new medicines.',
      'A software engineer or AI researcher.',
      'An engineer designing robots, electric vehicles or power systems.',
      'An entrepreneur, investor or finance expert.',
      'A lawyer, civil services officer or defence officer.',
      'A teacher, counsellor or social worker.',
      'A designer, architect, filmmaker or journalist.',
      'A mathematician, physicist or lab researcher.',
      'A farmer-scientist, wildlife expert or environmental specialist.',
      'A chef, sports coach, hotel manager or travel and event planner.',
      'A pilot, electrician, construction manager or logistics expert.',
    ]),
  },
  {
    questionId: 'Q15',
    orderIndex: 15,
    section: 'B',
    sectionTitle: SECTION_METADATA.B.title,
    sectionInstructions: SECTION_METADATA.B.instructions,
    prompt: 'You open a news app. Which headline would you tap first?',
    format: 'single_choice',
    shuffleable: true,
    options: buildClusterOptions('Q15', [
      '"New treatment gives hope to thousands of patients."',
      '"New AI tool changes how people work."',
      '"Engineers unveil a faster, cleaner electric train."',
      '"Start-up grows into a billion-dollar company."',
      '"Landmark court ruling changes a major law."',
      '"New teaching method helps students learn faster."',
      '"Young designer\'s film or collection wins an international award."',
      '"Scientists discover a new planet."',
      '"Farmers use new methods to protect crops from climate change."',
      '"Record crowds as the city hosts a major sports and music festival."',
      '"New highway and port cut transport time across the country."',
    ]),
  },
  {
    questionId: 'Q16',
    orderIndex: 16,
    section: 'B',
    sectionTitle: SECTION_METADATA.B.title,
    sectionInstructions: SECTION_METADATA.B.instructions,
    prompt: 'Which of these have you actually done in the last two years? (Select all that apply.)',
    format: 'select_all_with_exclusive',
    shuffleable: false,
    options: buildClusterOptions(
      'Q16',
      [
        'Followed a health, fitness or biology topic seriously, or helped with a health or first-aid activity.',
        'Built a website, app or game, or written code for something.',
        'Built or repaired an electronic or mechanical project.',
        'Sold something, run a stall or managed money for a group.',
        'Taken part in debate, mock parliament or Model UN, or followed law or political news closely.',
        'Taught, tutored or mentored someone.',
        'Made art, designs, videos or writing and shared them or entered a competition.',
        'Done a science or maths project, Olympiad or research-style work.',
        'Grown plants, cared for animals or joined an environment drive.',
        'Organised an event, played competitive sport or cooked for a group.',
        'Worked with vehicles, tools, construction or transport tasks.',
      ],
      { letter: 'L', code: 'NONE_OF_THESE_YET', text: 'None of these yet.', isExclusive: true }
    ),
  },
  {
    questionId: 'Q17',
    orderIndex: 17,
    section: 'B',
    sectionTitle: SECTION_METADATA.B.title,
    sectionInstructions: SECTION_METADATA.B.instructions,
    prompt: 'Which TWO fields would you LEAST want to work in, even if the pay was good? (Select up to two, or choose L.)',
    format: 'select_up_to_two_with_exclusive',
    shuffleable: false,
    options: buildClusterOptions(
      'Q17',
      [
        'Healthcare and life sciences.',
        'Technology and computing.',
        'Engineering and manufacturing.',
        'Business and finance.',
        'Law, government and defence.',
        'Teaching and social services.',
        'Art, media and design.',
        'Science and research.',
        'Agriculture and environment.',
        'Hospitality, tourism and sports.',
        'Construction, transport and skilled trades.',
      ],
      { letter: 'L', code: 'NONE_OPEN_TO_ALL', text: 'None, I am open to all of them.', isExclusive: true }
    ),
  },

  // ── Section C: Q18–Q27 (Reasoning / Aptitude) ────────────────────────────────────────
  {
    questionId: 'Q18',
    orderIndex: 18,
    section: 'C',
    sectionTitle: SECTION_METADATA.C.title,
    sectionInstructions: SECTION_METADATA.C.instructions,
    prompt: 'A recipe for 4 people uses 300 g of rice. How much rice is needed for 10 people?',
    format: 'aptitude_mcq',
    aptitudeArea: 'Numerical',
    correctOptionId: 'Q18_A',
    shuffleable: true,
    options: [
      { optionId: 'Q18_A', defaultLetter: 'A', text: '750 g', scoringCode: '750_G' },
      { optionId: 'Q18_B', defaultLetter: 'B', text: '800 g', scoringCode: '800_G' },
      { optionId: 'Q18_C', defaultLetter: 'C', text: '900 g', scoringCode: '900_G' },
      { optionId: 'Q18_D', defaultLetter: 'D', text: '1,000 g', scoringCode: '1000_G' },
    ],
  },
  {
    questionId: 'Q19',
    orderIndex: 19,
    section: 'C',
    sectionTitle: SECTION_METADATA.C.title,
    sectionInstructions: SECTION_METADATA.C.instructions,
    prompt: 'Read the passage.\n\nMany cities now build green roofs, which are rooftops covered with plants. These roofs soak up rainwater, keep buildings cooler and give birds and insects a place to live. However, they cost more to build than ordinary roofs and need regular care.\n\nWhich statement is best supported by the passage?',
    format: 'aptitude_mcq',
    aptitudeArea: 'Verbal',
    correctOptionId: 'Q19_C',
    shuffleable: true,
    options: [
      { optionId: 'Q19_A', defaultLetter: 'A', text: 'Green roofs are always cheaper than ordinary roofs.', scoringCode: 'A' },
      { optionId: 'Q19_B', defaultLetter: 'B', text: 'Green roofs harm birds and insects.', scoringCode: 'B' },
      { optionId: 'Q19_C', defaultLetter: 'C', text: 'Green roofs have both benefits and costs.', scoringCode: 'C' },
      { optionId: 'Q19_D', defaultLetter: 'D', text: 'Only very large cities can build green roofs.', scoringCode: 'D' },
    ],
  },
  {
    questionId: 'Q20',
    orderIndex: 20,
    section: 'C',
    sectionTitle: SECTION_METADATA.C.title,
    sectionInstructions: SECTION_METADATA.C.instructions,
    prompt: 'All the players in a school team are fit. Some of Meera\'s friends are players in the team. Which statement MUST be true?',
    format: 'aptitude_mcq',
    aptitudeArea: 'Abstract and spatial',
    correctOptionId: 'Q20_D',
    shuffleable: true,
    options: [
      { optionId: 'Q20_A', defaultLetter: 'A', text: 'All of Meera\'s friends are fit.', scoringCode: 'A' },
      { optionId: 'Q20_B', defaultLetter: 'B', text: 'None of Meera\'s friends are fit.', scoringCode: 'B' },
      { optionId: 'Q20_C', defaultLetter: 'C', text: 'Meera is a player in the team.', scoringCode: 'C' },
      { optionId: 'Q20_D', defaultLetter: 'D', text: 'Some of Meera\'s friends are fit.', scoringCode: 'D' },
    ],
  },
  {
    questionId: 'Q21',
    orderIndex: 21,
    section: 'C',
    sectionTitle: SECTION_METADATA.C.title,
    sectionInstructions: SECTION_METADATA.C.instructions,
    prompt: 'A bag costs ₹2,000. Its price is reduced by 20%, and then the reduced price is cut by another 10%. What is the final price?',
    format: 'aptitude_mcq',
    aptitudeArea: 'Numerical',
    correctOptionId: 'Q21_B',
    shuffleable: true,
    options: [
      { optionId: 'Q21_A', defaultLetter: 'A', text: '₹1,400', scoringCode: '1400' },
      { optionId: 'Q21_B', defaultLetter: 'B', text: '₹1,440', scoringCode: '1440' },
      { optionId: 'Q21_C', defaultLetter: 'C', text: '₹1,460', scoringCode: '1460' },
      { optionId: 'Q21_D', defaultLetter: 'D', text: '₹1,500', scoringCode: '1500' },
    ],
  },
  {
    questionId: 'Q22',
    orderIndex: 22,
    section: 'C',
    sectionTitle: SECTION_METADATA.C.title,
    sectionInstructions: SECTION_METADATA.C.instructions,
    prompt: 'Choose the word that best completes the sentence.\n\nThe scientist\'s results were so ________ that other researchers repeated the experiment and got the same answer.',
    format: 'aptitude_mcq',
    aptitudeArea: 'Verbal',
    correctOptionId: 'Q22_A',
    shuffleable: true,
    options: [
      { optionId: 'Q22_A', defaultLetter: 'A', text: 'reliable', scoringCode: 'RELIABLE' },
      { optionId: 'Q22_B', defaultLetter: 'B', text: 'surprising', scoringCode: 'SURPRISING' },
      { optionId: 'Q22_C', defaultLetter: 'C', text: 'lengthy', scoringCode: 'LENGTHY' },
      { optionId: 'Q22_D', defaultLetter: 'D', text: 'controversial', scoringCode: 'CONTROVERSIAL' },
    ],
  },
  {
    questionId: 'Q23',
    orderIndex: 23,
    section: 'C',
    sectionTitle: SECTION_METADATA.C.title,
    sectionInstructions: SECTION_METADATA.C.instructions,
    prompt: 'What number comes next? 2, 6, 12, 20, 30, ?',
    format: 'aptitude_mcq',
    aptitudeArea: 'Abstract and spatial',
    correctOptionId: 'Q23_C',
    shuffleable: true,
    options: [
      { optionId: 'Q23_A', defaultLetter: 'A', text: '36', scoringCode: '36' },
      { optionId: 'Q23_B', defaultLetter: 'B', text: '40', scoringCode: '40' },
      { optionId: 'Q23_C', defaultLetter: 'C', text: '42', scoringCode: '42' },
      { optionId: 'Q23_D', defaultLetter: 'D', text: '48', scoringCode: '48' },
    ],
  },
  {
    questionId: 'Q24',
    orderIndex: 24,
    section: 'C',
    sectionTitle: SECTION_METADATA.C.title,
    sectionInstructions: SECTION_METADATA.C.instructions,
    prompt: 'Arrange these into the most logical order.\n\nP. The results were recorded. Q. The experiment was conducted. R. A conclusion was drawn. S. The data was analysed.',
    format: 'aptitude_mcq',
    aptitudeArea: 'Verbal',
    correctOptionId: 'Q24_D',
    shuffleable: true,
    options: [
      { optionId: 'Q24_A', defaultLetter: 'A', text: 'P – Q – S – R', scoringCode: 'PQSR' },
      { optionId: 'Q24_B', defaultLetter: 'B', text: 'Q – P – R – S', scoringCode: 'QPRS' },
      { optionId: 'Q24_C', defaultLetter: 'C', text: 'S – Q – P – R', scoringCode: 'SQPR' },
      { optionId: 'Q24_D', defaultLetter: 'D', text: 'Q – P – S – R', scoringCode: 'QPSR' },
    ],
  },
  {
    questionId: 'Q25',
    orderIndex: 25,
    section: 'C',
    sectionTitle: SECTION_METADATA.C.title,
    sectionInstructions: SECTION_METADATA.C.instructions,
    prompt: 'A cube has all six faces painted. It is then cut into 27 equal small cubes (3 × 3 × 3). How many small cubes have exactly two painted faces?',
    format: 'aptitude_mcq',
    aptitudeArea: 'Abstract and spatial',
    correctOptionId: 'Q25_B',
    shuffleable: true,
    options: [
      { optionId: 'Q25_A', defaultLetter: 'A', text: '8', scoringCode: '8' },
      { optionId: 'Q25_B', defaultLetter: 'B', text: '12', scoringCode: '12' },
      { optionId: 'Q25_C', defaultLetter: 'C', text: '16', scoringCode: '16' },
      { optionId: 'Q25_D', defaultLetter: 'D', text: '24', scoringCode: '24' },
    ],
  },
  {
    questionId: 'Q26',
    orderIndex: 26,
    section: 'C',
    sectionTitle: SECTION_METADATA.C.title,
    sectionInstructions: SECTION_METADATA.C.instructions,
    prompt: 'Three gears A, B and C are in a row, and each meshes with the next one. If gear A turns clockwise, which way does gear C turn?',
    format: 'aptitude_mcq',
    aptitudeArea: 'Abstract and spatial',
    correctOptionId: 'Q26_C',
    shuffleable: true,
    options: [
      { optionId: 'Q26_A', defaultLetter: 'A', text: 'Anticlockwise', scoringCode: 'ANTICLOCKWISE' },
      { optionId: 'Q26_B', defaultLetter: 'B', text: 'It does not turn', scoringCode: 'NO_TURN' },
      { optionId: 'Q26_C', defaultLetter: 'C', text: 'Clockwise', scoringCode: 'CLOCKWISE' },
      { optionId: 'Q26_D', defaultLetter: 'D', text: 'It depends on the size of the gears', scoringCode: 'DEPENDS' },
    ],
  },
  {
    questionId: 'Q27',
    orderIndex: 27,
    section: 'C',
    sectionTitle: SECTION_METADATA.C.title,
    sectionInstructions: SECTION_METADATA.C.instructions,
    prompt: 'Six workers can finish a job in 12 days. After 4 days, two workers leave. If all workers work at the same constant rate, how many days in total will the job take?',
    format: 'aptitude_mcq',
    aptitudeArea: 'Numerical',
    correctOptionId: 'Q27_B',
    shuffleable: true,
    options: [
      { optionId: 'Q27_A', defaultLetter: 'A', text: '14 days', scoringCode: '14' },
      { optionId: 'Q27_B', defaultLetter: 'B', text: '16 days', scoringCode: '16' },
      { optionId: 'Q27_C', defaultLetter: 'C', text: '18 days', scoringCode: '18' },
      { optionId: 'Q27_D', defaultLetter: 'D', text: '20 days', scoringCode: '20' },
    ],
  },

  // ── Section D: Q28–Q30 (Work Values, Setting & Training Horizon) ───────────────────────
  {
    questionId: 'Q28',
    orderIndex: 28,
    section: 'D',
    sectionTitle: SECTION_METADATA.D.title,
    sectionInstructions: SECTION_METADATA.D.instructions,
    prompt: 'Which TWO things matter most to you in a future job? (Select exactly two.)',
    format: 'select_two',
    shuffleable: true,
    options: [
      { optionId: 'Q28_SECURITY', defaultLetter: 'A', text: 'Job security and a steady income.', scoringCode: 'SECURITY' },
      { optionId: 'Q28_EARNINGS', defaultLetter: 'B', text: 'High earning potential.', scoringCode: 'EARNINGS' },
      { optionId: 'Q28_IMPACT', defaultLetter: 'C', text: 'Helping people or society.', scoringCode: 'IMPACT' },
      { optionId: 'Q28_CREATIVITY', defaultLetter: 'D', text: 'Creativity and freedom to express ideas.', scoringCode: 'CREATIVITY' },
      { optionId: 'Q28_STATUS_LEADERSHIP', defaultLetter: 'E', text: 'Recognition, status and leadership.', scoringCode: 'STATUS_LEADERSHIP' },
      { optionId: 'Q28_LEARNING_CHALLENGE', defaultLetter: 'F', text: 'Learning new things and tackling challenges.', scoringCode: 'LEARNING_CHALLENGE' },
      { optionId: 'Q28_WORK_LIFE_BALANCE', defaultLetter: 'G', text: 'Free time and a good work-life balance.', scoringCode: 'WORK_LIFE_BALANCE' },
    ],
  },
  {
    questionId: 'Q29',
    orderIndex: 29,
    section: 'D',
    sectionTitle: SECTION_METADATA.D.title,
    sectionInstructions: SECTION_METADATA.D.instructions,
    prompt: 'Where would you most like to spend your working days?',
    format: 'single_choice',
    shuffleable: true,
    options: [
      { optionId: 'Q29_DESK_BASED', defaultLetter: 'A', text: 'At a desk or computer (office, lab or remote work).', scoringCode: 'DESK_BASED' },
      { optionId: 'Q29_PEOPLE_FACING_INDOORS', defaultLetter: 'B', text: 'Indoors with people (school, hospital, shop, hotel or bank).', scoringCode: 'PEOPLE_FACING_INDOORS' },
      { optionId: 'Q29_HANDS_ON_WORKPLACE', defaultLetter: 'C', text: 'In a hands-on workplace (workshop, kitchen, studio or factory).', scoringCode: 'HANDS_ON_WORKPLACE' },
      { optionId: 'Q29_OUTDOOR_OR_MOBILE', defaultLetter: 'D', text: 'Outdoors or on the move (field sites, travel or vehicles).', scoringCode: 'OUTDOOR_OR_MOBILE' },
    ],
  },
  {
    questionId: 'Q30',
    orderIndex: 30,
    section: 'D',
    sectionTitle: SECTION_METADATA.D.title,
    sectionInstructions: SECTION_METADATA.D.instructions,
    prompt: 'After school or college, how long are you willing to keep studying or training before you start earning?',
    format: 'single_choice',
    shuffleable: false,
    options: [
      { optionId: 'Q30_UP_TO_1_YEAR', defaultLetter: 'A', text: 'Up to 1 year (a certificate, diploma or skills course).', scoringCode: 'UP_TO_1_YEAR' },
      { optionId: 'Q30_ABOUT_3_TO_4_YEARS', defaultLetter: 'B', text: 'About 3–4 years (a bachelor\'s degree).', scoringCode: 'ABOUT_3_TO_4_YEARS' },
      { optionId: 'Q30_ABOUT_5_TO_6_YEARS', defaultLetter: 'C', text: 'About 5–6 years (a professional degree, or a bachelor\'s plus a master\'s).', scoringCode: 'ABOUT_5_TO_6_YEARS' },
      { optionId: 'Q30_SEVEN_OR_MORE_YEARS', defaultLetter: 'D', text: '7 years or more, if the career is worth it.', scoringCode: 'SEVEN_OR_MORE_YEARS' },
      { optionId: 'Q30_UNDECIDED', defaultLetter: 'E', text: 'I am not sure yet.', scoringCode: 'UNDECIDED' },
    ],
  },
];

/** Deterministic seeded PRNG (Mulberry32) for reproducible option shuffling without mutating internal IDs. */
function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface PublicCca30Question {
  questionId: string;
  orderIndex: number;
  section: Cca30SectionId;
  sectionTitle: string;
  sectionInstructions: string;
  prompt: string;
  format: Cca30ResponseFormat;
  options?: Array<{ optionId: string; text: string; isExclusive?: boolean }>;
  activities?: Array<{ activityId: string; text: string }>;
}

/**
 * Returns participant-safe CCA30 v2 questions:
 * - Strips Aptitude correctOptionId and all internal scoringCode / riasecCode metadata.
 * - Optionally shuffles shuffleable options/activities deterministically using `shuffleSeed`
 *   while preserving stable optionId / activityId values.
 */
export function getPublicCca30Questions(shuffleSeed?: string): PublicCca30Question[] {
  return CCA30_V2_QUESTIONS.map((q) => {
    const rng = shuffleSeed && q.shuffleable ? mulberry32(hashSeed(`${shuffleSeed}:${q.questionId}`)) : null;

    const options = q.options
      ? (rng ? shuffleWithRng(q.options, rng) : q.options).map((o) => ({
          optionId: o.optionId,
          text: o.text,
          ...(o.isExclusive ? { isExclusive: true } : {}),
        }))
      : undefined;

    const activities = q.activities
      ? (rng ? shuffleWithRng(q.activities, rng) : q.activities).map((a) => ({
          activityId: a.activityId,
          text: a.text,
        }))
      : undefined;

    return {
      questionId: q.questionId,
      orderIndex: q.orderIndex,
      section: q.section,
      sectionTitle: q.sectionTitle,
      sectionInstructions: q.sectionInstructions,
      prompt: q.prompt,
      format: q.format,
      ...(options ? { options } : {}),
      ...(activities ? { activities } : {}),
    };
  });
}
