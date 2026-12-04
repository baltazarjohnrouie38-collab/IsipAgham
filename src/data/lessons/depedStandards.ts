import type {
  BuiltInLesson,
  DepedLessonAlignment,
  LessonKeyTerm,
  LessonWorkedExample,
} from '../../types';

export interface LessonDepedEnrichment {
  competencyCode: string;
  quarter?: string;
  learningCompetency: string;
  contentStandard?: string;
  performanceStandard?: string;
  detailedTerms?: LessonKeyTerm[];
  additionalExamples: LessonWorkedExample[];
  extraRealWorldExamples?: string[];
  commonMistakes: string[];
}

export const DEPED_STRANDS: Record<
  string,
  Pick<DepedLessonAlignment, 'track' | 'courseTitle' | 'quarter' | 'contentStandard' | 'performanceStandard'>
> = {
  measurement: {
    track: 'Grade 12 Academic Track · STEM',
    courseTitle: 'General Physics 1',
    quarter: 'Quarter 1 · Units, Measurement & Kinematics',
    contentStandard:
      'Demonstrates understanding of the nature of physics, SI measurement standards, experimental uncertainty, and 1D/2D translational vectors.',
    performanceStandard:
      'Solve, using experimental and theoretical approaches, multi-concept, rich-context problems involving measurement, vectors, and motion.',
  },
  kinematics: {
    track: 'Grade 12 Academic Track · STEM',
    courseTitle: 'General Physics 1',
    quarter: 'Quarter 1 · Kinematics in 1D & 2D',
    contentStandard:
      'Demonstrates understanding of uniformly accelerated motion, motion graphs, free fall, projectile trajectories, circular motion, and relative velocity.',
    performanceStandard:
      'Collect and interpret motion data and solve rich-context 1D and 2D kinematics problems with full vector and graphical justification.',
  },
  dynamics: {
    track: 'Grade 12 Academic Track · STEM',
    courseTitle: 'General Physics 1',
    quarter: 'Quarter 2 · Forces, Work, Energy & Momentum',
    contentStandard:
      'Demonstrates understanding of Newton’s laws of motion, free-body diagrams, friction, work-energy theorem, power, impulse, and conservation of momentum.',
    performanceStandard:
      'Design free-body analyses and solve real-world engineering and collision problems using Newton’s laws and conservation principles.',
  },
  rotation: {
    track: 'Grade 12 Academic Track · STEM',
    courseTitle: 'General Physics 1',
    quarter: 'Quarter 2 · Rotational Dynamics & Oscillations',
    contentStandard:
      'Demonstrates understanding of rotational kinematics, torque, moment of inertia, conservation of angular momentum, and simple harmonic motion.',
    performanceStandard:
      'Analyze rigid-body equilibrium, spinning systems, springs, and pendulums in classroom labs and multi-step DepEd assessments.',
  },
  gravityFluids: {
    track: 'Grade 12 Academic Track · STEM',
    courseTitle: 'General Physics 2',
    quarter: 'Quarter 3 · Gravitation & Fluid Mechanics',
    contentStandard:
      'Demonstrates understanding of Newton’s law of universal gravitation, hydrostatic pressure, Pascal’s principle, buoyancy, continuity, and Bernoulli’s equation.',
    performanceStandard:
      'Solve multi-concept problems and evaluate Philippine civil, marine, and atmospheric applications of gravity and fluid mechanics.',
  },
  thermo: {
    track: 'Grade 12 Academic Track · STEM',
    courseTitle: 'General Physics 2',
    quarter: 'Quarter 3 · Thermal Physics & Thermodynamics',
    contentStandard:
      'Demonstrates understanding of thermal equilibrium, temperature scales, heat transfer, calorimetry, phase changes, thermal expansion, and the laws of thermodynamics.',
    performanceStandard:
      'Analyze thermal systems, heat engines, refrigeration cycles, and Philippine geothermal or solar energy efficiency under DepEd STEM guidelines.',
  },
  electrostatics: {
    track: 'Grade 12 Academic Track · STEM',
    courseTitle: 'General Physics 2 / Physics 3',
    quarter: 'Quarter 3–4 · Electrostatics & Capacitance',
    contentStandard:
      'Demonstrates understanding of electric charge quantization, Coulomb’s law, electric fields, electric potential, potential energy, and parallel-plate capacitors.',
    performanceStandard:
      'Calculate net electrostatic forces, fields, and energy storage in multi-charge configurations and capacitor networks.',
  },
  circuits: {
    track: 'Grade 12 Academic Track · STEM',
    courseTitle: 'General Physics 2 / Physics 3',
    quarter: 'Quarter 4 · DC Circuits & Electromagnetism',
    contentStandard:
      'Demonstrates understanding of current, resistance, Ohm’s law, series-parallel circuits, magnetic force, Biot-Savart / Ampère laws, Faraday’s law, Lenz’s law, and AC devices.',
    performanceStandard:
      'Analyze household and laboratory circuits, electric motors, generators, and transformers safely and quantitatively.',
  },
};

export function inferStrandForLesson(lesson: BuiltInLesson) {
  if (lesson.course === 'Physics 1') {
    if (['1.1', '1.2', '1.3', '1.4'].includes(lesson.id)) return DEPED_STRANDS.measurement;
    if (lesson.term === 1) return DEPED_STRANDS.kinematics;
    if (['2.8', '2.9', '2.10', '2.11', '2.12', '2.13', '2.14'].includes(lesson.id)) {
      return DEPED_STRANDS.rotation;
    }
    return DEPED_STRANDS.dynamics;
  }
  if (lesson.course === 'Physics 2') {
    if (['3.1', '3.2', '3.3', '3.4', '3.5', '3.6', '3.7', '3.8', '3.9'].includes(lesson.id)) {
      return DEPED_STRANDS.gravityFluids;
    }
    return DEPED_STRANDS.thermo;
  }
  const num = Number(lesson.id.replace('p3-', ''));
  if (num <= 5 || num === 7 || num === 8) return DEPED_STRANDS.electrostatics;
  return DEPED_STRANDS.circuits;
}

export function mergeLessonWithDeped(
  base: BuiltInLesson,
  enrichment?: LessonDepedEnrichment
): BuiltInLesson {
  const strand = inferStrandForLesson(base);

  const depedAlignment: DepedLessonAlignment = {
    track: strand.track,
    courseTitle: strand.courseTitle,
    quarter: enrichment?.quarter || strand.quarter,
    competencyCode: enrichment?.competencyCode || `STEM_GP12-${base.code.replace('.', '_')}`,
    contentStandard: enrichment?.contentStandard || strand.contentStandard,
    performanceStandard: enrichment?.performanceStandard || strand.performanceStandard,
    learningCompetency: enrichment?.learningCompetency || base.objective,
  };

  // Merge detailed terms cleanly, preserving base terms not duplicated
  const baseTerms = base.keyTerms || [];
  let keyTerms: LessonKeyTerm[] = baseTerms;
  if (enrichment?.detailedTerms?.length) {
    const detailedNames = new Set(
      enrichment.detailedTerms.map((t) => t.term.toLowerCase().split('(')[0].trim())
    );
    const remainingBase = baseTerms.filter(
      (bt) => !detailedNames.has(bt.term.toLowerCase().split('(')[0].trim())
    );
    keyTerms = [...enrichment.detailedTerms, ...remainingBase];
  }

  const realWorldExamples = enrichment?.extraRealWorldExamples?.length
    ? [...(base.realWorldExamples || []), ...enrichment.extraRealWorldExamples]
    : base.realWorldExamples;

  return {
    ...base,
    depedAlignment,
    keyTerms,
    realWorldExamples,
    workedExample: {
      title: base.workedExample.title || 'Example 1 · Core Concept Application',
      difficulty: base.workedExample.difficulty || 'Foundation',
      ...base.workedExample,
    },
    additionalExamples: enrichment?.additionalExamples || base.additionalExamples || [],
    commonMistakes: enrichment?.commonMistakes || base.commonMistakes || [],
  };
}
