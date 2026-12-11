import {
  CCA30_V2_QUESTIONS,
  TrainingHorizonCode,
  WorkSettingCode,
  WorkValueCode,
} from '../../data/cca30/v2/questions.js';
import { Cca30V2ResponseMap } from './cca30ValidationService.js';

export const WORK_VALUE_LABELS: Record<WorkValueCode, string> = {
  SECURITY: 'Job security and a steady income',
  EARNINGS: 'High earning potential',
  IMPACT: 'Helping people or society',
  CREATIVITY: 'Creativity and freedom to express ideas',
  STATUS_LEADERSHIP: 'Recognition, status and leadership',
  LEARNING_CHALLENGE: 'Learning new things and tackling challenges',
  WORK_LIFE_BALANCE: 'Free time and a good work-life balance',
};

export const WORK_SETTING_LABELS: Record<WorkSettingCode, string> = {
  DESK_BASED: 'Desk-based (office, lab or remote work)',
  PEOPLE_FACING_INDOORS: 'People-facing indoors (school, hospital, shop, hotel or bank)',
  HANDS_ON_WORKPLACE: 'Hands-on workplace (workshop, kitchen, studio or factory)',
  OUTDOOR_OR_MOBILE: 'Outdoors or on the move (field sites, travel or vehicles)',
};

export const TRAINING_HORIZON_LABELS: Record<TrainingHorizonCode, string> = {
  UP_TO_1_YEAR: 'Up to 1 year',
  ABOUT_3_TO_4_YEARS: 'About 3–4 years',
  ABOUT_5_TO_6_YEARS: 'About 5–6 years',
  SEVEN_OR_MORE_YEARS: '7 years or more',
  UNDECIDED: 'Undecided / not sure yet',
};

export interface WorkPreferencesResult {
  selectedValues: WorkValueCode[];
  selectedValueLabels: string[];
  workSetting: WorkSettingCode | null;
  workSettingLabel: string | null;
  trainingHorizon: TrainingHorizonCode | null;
  trainingHorizonLabel: string | null;
  isTrainingUndecided: boolean;
}

export function scoreWorkPreferences(responseMap: Cca30V2ResponseMap): WorkPreferencesResult {
  const qMap = new Map(CCA30_V2_QUESTIONS.map((q) => [q.questionId, q]));

  const selectedValues: WorkValueCode[] = [];
  const r28 = responseMap.Q28;
  if (r28?.format === 'select_two') {
    const q28 = qMap.get('Q28');
    const byId = new Map((q28?.options ?? []).map((o) => [o.optionId, o]));
    for (const id of r28.selectedOptionIds) {
      const code = byId.get(id)?.scoringCode as WorkValueCode | undefined;
      if (code && code in WORK_VALUE_LABELS) {
        selectedValues.push(code);
      }
    }
  }

  let workSetting: WorkSettingCode | null = null;
  const r29 = responseMap.Q29;
  if (r29?.format === 'single_choice') {
    const q29 = qMap.get('Q29');
    const opt = (q29?.options ?? []).find((o) => o.optionId === r29.selectedOptionId);
    if (opt && opt.scoringCode in WORK_SETTING_LABELS) {
      workSetting = opt.scoringCode as WorkSettingCode;
    }
  }

  let trainingHorizon: TrainingHorizonCode | null = null;
  const r30 = responseMap.Q30;
  if (r30?.format === 'single_choice') {
    const q30 = qMap.get('Q30');
    const opt = (q30?.options ?? []).find((o) => o.optionId === r30.selectedOptionId);
    if (opt && opt.scoringCode in TRAINING_HORIZON_LABELS) {
      trainingHorizon = opt.scoringCode as TrainingHorizonCode;
    }
  }

  return {
    selectedValues,
    selectedValueLabels: selectedValues.map((v) => WORK_VALUE_LABELS[v]),
    workSetting,
    workSettingLabel: workSetting ? WORK_SETTING_LABELS[workSetting] : null,
    trainingHorizon,
    trainingHorizonLabel: trainingHorizon ? TRAINING_HORIZON_LABELS[trainingHorizon] : null,
    isTrainingUndecided: trainingHorizon === 'UNDECIDED',
  };
}
