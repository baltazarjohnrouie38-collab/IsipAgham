import term1Data from './term1.json';
import term2Data from './term2.json';
import term3Data from './term3.json';
import physics3Data from './physics3.json';
import { mergeLessonWithDeped, type LessonDepedEnrichment } from './depedStandards';
import { ENRICHMENT_PHYSICS_1 } from './enrichmentPhysics1';
import { ENRICHMENT_PHYSICS_2 } from './enrichmentPhysics2';
import { ENRICHMENT_PHYSICS_3 } from './enrichmentPhysics3';
import type { BuiltInLesson, PhysicsCourse } from '../../types';

export interface CourseInfo {
  course: PhysicsCourse;
  shortTitle: string;
  fullTitle: string;
  description: string;
}

export const COURSES_META: CourseInfo[] = [
  {
    course: 'Physics 1',
    shortTitle: 'Physics 1',
    fullTitle: 'Physics 1: Measurements, Kinematics, and Dynamics',
    description:
      'DepEd General Physics 1 (Q1–Q2): SI units, uncertainty, 1D/2D kinematics, projectiles, circular motion, Newton’s laws, work, energy, momentum, rotation, and SHM.',
  },
  {
    course: 'Physics 2',
    shortTitle: 'Physics 2',
    fullTitle: 'Physics 2: Gravity, Fluid Mechanics, Heat, and Thermodynamics',
    description:
      'DepEd General Physics 2 (Q3): Universal gravitation, hydrostatics, Pascal & Archimedes principles, Bernoulli equation, heat transfer, expansion, and thermodynamic laws.',
  },
  {
    course: 'Physics 3',
    shortTitle: 'Physics 3',
    fullTitle: 'Physics 3: Electricity and Electromagnetism',
    description:
      'DepEd Physics 3 / GP2 (Q3–Q4): Electrostatics, Coulomb’s law, electric fields & potential, capacitance, DC circuits, magnetic fields, Faraday & Lenz laws, and AC machines.',
  },
];

const ALL_ENRICHMENTS: Record<string, LessonDepedEnrichment> = {
  ...ENRICHMENT_PHYSICS_1,
  ...ENRICHMENT_PHYSICS_2,
  ...ENRICHMENT_PHYSICS_3,
};

function enrichList(raw: BuiltInLesson[]): BuiltInLesson[] {
  return raw.map((lesson) => mergeLessonWithDeped(lesson, ALL_ENRICHMENTS[lesson.id]));
}

export const PHYSICS1_LESSONS = enrichList([
  ...(term1Data as BuiltInLesson[]),
  ...(term2Data as BuiltInLesson[]),
]);
export const PHYSICS2_LESSONS = enrichList(term3Data as BuiltInLesson[]);
export const PHYSICS3_LESSONS = enrichList(physics3Data as BuiltInLesson[]);

export const ALL_LESSONS: BuiltInLesson[] = [
  ...PHYSICS1_LESSONS,
  ...PHYSICS2_LESSONS,
  ...PHYSICS3_LESSONS,
];

export function getLessonById(id: string | undefined | null): BuiltInLesson | undefined {
  if (!id) return undefined;
  return ALL_LESSONS.find((l) => l.id === id);
}

export function getLessonsByCourse(course: PhysicsCourse): BuiltInLesson[] {
  return ALL_LESSONS.filter((l) => l.course === course);
}

export function getPreviousLesson(currentId: string): BuiltInLesson | undefined {
  const idx = ALL_LESSONS.findIndex((l) => l.id === currentId);
  if (idx <= 0) return undefined;
  return ALL_LESSONS[idx - 1];
}

export function getNextLesson(currentId: string): BuiltInLesson | undefined {
  const idx = ALL_LESSONS.findIndex((l) => l.id === currentId);
  if (idx === -1 || idx + 1 >= ALL_LESSONS.length) return undefined;
  return ALL_LESSONS[idx + 1];
}

export function buildLessonStudyText(lesson: BuiltInLesson): string {
  const sections = [
    `${lesson.code} ${lesson.title} (${lesson.course})`,
    `Objective: ${lesson.objective}`,
    `Key Formula: ${lesson.keyFormula}`,
  ];

  if (lesson.depedAlignment) {
    sections.push(
      `DepEd Curriculum Alignment (${lesson.depedAlignment.competencyCode} · ${lesson.depedAlignment.quarter}):\n` +
        `- Course: ${lesson.depedAlignment.track} — ${lesson.depedAlignment.courseTitle}\n` +
        `- Content Standard: ${lesson.depedAlignment.contentStandard}\n` +
        `- Performance Standard: ${lesson.depedAlignment.performanceStandard}\n` +
        `- Learning Competency: ${lesson.depedAlignment.learningCompetency}`
    );
  }

  sections.push(`Explanation:\n${lesson.explanation}`);

  if (lesson.keyTerms?.length) {
    sections.push(
      `Detailed Definitions & Formulas:\n${lesson.keyTerms
        .map((kt) => {
          const meta = [kt.symbol ? `Symbol: ${kt.symbol}` : '', kt.unit ? `Unit: ${kt.unit}` : '', kt.formulaLink ? `Link: ${kt.formulaLink}` : '']
            .filter(Boolean)
            .join(' | ');
          return meta ? `- ${kt.term} [${meta}]: ${kt.definition}` : `- ${kt.term}: ${kt.definition}`;
        })
        .join('\n')}`
    );
  }

  if (lesson.realWorldExamples?.length) {
    sections.push(
      `Real-World Philippine & STEM Examples:\n${lesson.realWorldExamples
        .map((ex) => `- ${ex}`)
        .join('\n')}`
    );
  }

  const allExamples = [lesson.workedExample, ...(lesson.additionalExamples || [])];
  allExamples.forEach((ex, exIdx) => {
    const steps = ex.solutionSteps.map((s, i) => `Step ${i + 1}: ${s}`).join('\n');
    const heading = ex.title || `Worked Example ${exIdx + 1}`;
    sections.push(
      `${heading}${ex.difficulty ? ` (${ex.difficulty})` : ''}:\nProblem: ${ex.problem}\n${steps}\nAnswer: ${ex.finalAnswer}`
    );
  });

  if (lesson.commonMistakes?.length) {
    sections.push(
      `Common Student Mistakes & DepEd Exam Tips:\n${lesson.commonMistakes
        .map((m) => `- ${m}`)
        .join('\n')}`
    );
  }

  return sections.join('\n\n');
}
