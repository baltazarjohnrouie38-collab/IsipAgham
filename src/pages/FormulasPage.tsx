import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Sigma } from 'lucide-react';
import { ALL_LESSONS } from '../data/lessons';
import { FORMULA_TOPIC_GROUPS } from '../data/formulas';
import { PageHeader } from '../components/ui/PageHeader';
import { QuickFormulasView } from '../components/study/QuickFormulasView';

export const FormulasPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Learn Physics"
        subtitle={`${ALL_LESSONS.length} core equations from Physics 1, Physics 2, and Physics 3 organized across ${FORMULA_TOPIC_GROUPS.length} study topics`}
      />

      {/* Matching Learn Hub Switcher back to Lessons */}
      <div className="inline-flex items-center gap-1 p-1.5 rounded-full liquid-glass w-fit">
        <Link
          to="/lessons"
          className="px-4 min-h-[40px] rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors"
        >
          <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Lessons ({ALL_LESSONS.length})</span>
        </Link>
        <span className="liquid-lens-active px-4 min-h-[40px] rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 text-[#007AFF] dark:text-[#4DA3FF]">
          <Sigma className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Formula Sheet</span>
        </span>
      </div>

      <QuickFormulasView />
    </div>
  );
};

export default FormulasPage;
