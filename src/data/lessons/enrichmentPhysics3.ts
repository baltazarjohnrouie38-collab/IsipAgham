import type { LessonDepedEnrichment } from './depedStandards';

export const ENRICHMENT_PHYSICS_3: Record<string, LessonDepedEnrichment> = {
  'p3-1': {
    competencyCode: 'STEM_GP12EM-IIIa-1',
    learningCompetency:
      'Describe using diagrams and charge conservation the charging of objects by friction, conduction, and electrostatic induction.',
    detailedTerms: [
      {
        term: 'Elementary Charge & Quantization',
        symbol: '$e$',
        unit: '$1.602 \\times 10^{-19}\\text{ C}$',
        formulaLink: '$q = n\\,e$ ($n \\in \\mathbb{Z}$)',
        definition:
          'Net electric charge always exists as an integer multiple of the elementary electron/proton charge $e$; electrons—not protons—transfer between solid materials.',
      },
      {
        term: 'Charging by Conduction vs. Induction',
        symbol: 'Contact vs. No-contact',
        unit: 'Same sign vs. Opposite sign',
        formulaLink: 'Conduction shares rod sign; grounded induction yields opposite sign',
        definition:
          'Direct contact shares excess charge (leaving both objects same sign), whereas electrostatic induction with temporary grounding leaves the conductor oppositely charged without losing charge from the inducing rod.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Counting Transferred Electrons',
        difficulty: 'Standard',
        problem:
          'A plastic comb rubbed on dry hair acquires a net charge of $q = -4.8\\text{ nC}$ ($-4.8 \\times 10^{-9}\\text{ C}$). How many excess electrons moved onto the comb?',
        solutionSteps: [
          'Use quantization $n = \\frac{|q|}{e} = \\frac{4.8 \\times 10^{-9}\\text{ C}}{1.60 \\times 10^{-19}\\text{ C}}$.',
          'Divide: $n = 3.0 \\times 10^{10}$ excess electrons.',
        ],
        finalAnswer: '$3.0 \\times 10^{10}$ excess electrons',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Identical Touching Metal Spheres',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'Two identical conducting spheres carry $+10\\,\\mu\\text{C}$ and $-4\\,\\mu\\text{C}$. They touch briefly and separate. What final charge sits on each sphere, and how much charge transferred?',
        solutionSteps: [
          'Conservation of charge gives total $Q_{\\text{tot}} = +10 - 4 = +6\\,\\mu\\text{C}$.',
          'Symmetry splits charge equally: $q_f = \\frac{+6\\,\\mu\\text{C}}{2} = +3\\,\\mu\\text{C}$ on each sphere.',
          'Net charge change per sphere is $7\\,\\mu\\text{C}$ via electron migration from negative to positive sphere.',
        ],
        finalAnswer: '$+3\\,\\mu\\text{C}$ on each sphere ($7\\,\\mu\\text{C}$ transferred)',
      },
    ],
    commonMistakes: [
      'Saying protons jump from fur onto glass to leave it positive—only mobile valence electrons move in solid charging processes!',
    ],
  },
  'p3-2': {
    competencyCode: 'STEM_GP12EM-IIIa-6',
    learningCompetency:
      'Calculate the net electric force on a point charge exerted by a system of point charges in 1D and 2D using Coulomb’s law and superposition.',
    detailedTerms: [
      {
        term: 'Coulomb’s Law',
        symbol: '$F_E$',
        unit: '$\\text{N}$',
        formulaLink: '$F = k\\frac{|q_1 q_2|}{r^2},\\; k = 8.99 \\times 10^9\\text{ N}\\cdot\\text{m}^2/\\text{C}^2$',
        definition:
          'Electrostatic force proportional to charge product and inversely proportional to separation squared; repulsive for like signs, attractive for opposite signs.',
      },
      {
        term: 'Principle of Superposition',
        symbol: '$\\vec{F}_{\\text{net}}$',
        unit: '$\\text{N}$',
        formulaLink: '$\\vec{F}_{\\text{net}} = \\sum \\vec{F}_i$ (vector sum)',
        definition:
          'Total electrostatic force on any target charge equals the vector sum of independent pairwise Coulomb forces from all surrounding charges.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Distance Scaling of Force',
        difficulty: 'Standard',
        problem:
          'Two charges repel with $F_1 = 36\\text{ mN}$ at separation $r$. What is the new force if both charges double in magnitude AND separation increases to $3r$?',
        solutionSteps: [
          'Use scaling: $F_2 = F_1 \\cdot \\frac{(2)(2)}{3^2} = 36\\text{ mN} \\times \\frac{4}{9}$.',
          'Evaluate: $F_2 = 16\\text{ mN}$.',
        ],
        finalAnswer: '$F_2 = 16\\text{ mN}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: 1D Equilibrium Null Point',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'Charge $q_1 = +4.0\\,\\mu\\text{C}$ is at $x = 0$ and $q_2 = +9.0\\,\\mu\\text{C}$ is at $x = 5.0\\text{ m}$. Where between them can a test charge $q_0$ sit with zero net electric force?',
        solutionSteps: [
          'For zero net force between two like-sign charges, magnitudes balance: $\\frac{4.0}{x^2} = \\frac{9.0}{(5.0 - x)^2}$.',
          'Take square roots: $\\frac{2.0}{x} = \\frac{3.0}{5.0 - x} \\implies 3x = 10 - 2x \\implies 5x = 10 \\implies x = 2.0\\text{ m}$ (closer to the weaker charge!).',
        ],
        finalAnswer: '$x = 2.0\\text{ m}$ from $+4.0\\,\\mu\\text{C}$',
      },
    ],
    commonMistakes: [
      'Plugging microcoulombs ($\\mu\\text{C}$) directly into $k q_1 q_2 / r^2$ without converting $\\mu\\text{C} = 10^{-6}\\text{ C}$ or $\\text{cm} = 10^{-2}\\text{ m}$.',
      'Putting negative signs inside $|q_1 q_2|$ and guessing direction from algebra instead of drawing attraction/repulsion arrows.',
    ],
  },
  'p3-3': {
    competencyCode: 'STEM_GP12EM-IIIa-10',
    learningCompetency:
      'Calculate the electric field due to a point charge or system of charges and sketch electric field line patterns.',
    detailedTerms: [
      {
        term: 'Electric Field Vector',
        symbol: '$\\vec{E}$',
        unit: '$\\text{N/C}$ (or $\\text{V/m}$)',
        formulaLink: '$\\vec{E} = \\frac{\\vec{F}}{q_0},\\; E = k\\frac{|q|}{r^2}$',
        definition:
          'Force per unit positive test charge at a point in space; points radially outward from $+$ charges and radially inward toward $-$ charges.',
      },
      {
        term: 'Electric Field Lines',
        symbol: 'Field density',
        unit: 'Visual map',
        formulaLink: 'Dense lines = strong $\\vec{E}$; never cross',
        definition:
          'Tangent lines tracing the direction of force on a positive test charge; start on positive charges and terminate on negative charges.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Point Charge Field Strength',
        difficulty: 'Standard',
        problem:
          'Find the magnitude and direction of the electric field $0.30\\text{ m}$ east of a negative point charge $q = -2.0\\,\\mu\\text{C}$ ($k = 8.99\\times 10^9$).',
        solutionSteps: [
          'Magnitude: $E = \\frac{(8.99\\times 10^9)(2.0\\times 10^{-6})}{(0.30)^2} = \\frac{17,980}{0.090} \\approx 2.0 \\times 10^5\\text{ N/C}$.',
          'Direction: Because $q < 0$, $\\vec{E}$ points TOWARD the charge—i.e., due west.',
        ],
        finalAnswer: '$E \\approx 2.0 \\times 10^5\\text{ N/C}$ due west',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Midpoint Field of Equal Opposite Dipole',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'Charges $q_A = +5.0\\text{ nC}$ at $x = -0.10\\text{ m}$ and $q_B = -5.0\\text{ nC}$ at $x = +0.10\\text{ m}$ form a dipole. Find the net electric field at the origin ($x = 0$).',
        solutionSteps: [
          'Positive $q_A$ pushes test charge away toward $+x$; negative $q_B$ ALSO pulls toward $+x$—fields ADD instead of canceling!',
          'Each contributes $E_1 = \\frac{(8.99\\times 10^9)(5.0\\times 10^{-9})}{(0.10)^2} = 4,495\\text{ N/C}$.',
          'Sum in $+x$: $E_{\\text{net}} = 2(4,495) \\approx 8,990\\text{ N/C}$ toward $+x$.',
        ],
        finalAnswer: '$E_{\\text{net}} \\approx 8.99 \\times 10^3\\text{ N/C}$ in the $+x$ direction',
      },
    ],
    commonMistakes: [
      'Thinking $\\vec{E} = 0$ halfway between $+q$ and $-q$ (it cancels only between EQUAL-SIGN charges; between $+q$ and $-q$ both arrows point the same way!).',
    ],
  },
  'p3-4': {
    competencyCode: 'STEM_GP12EM-IIIa-12',
    learningCompetency:
      'Solve trajectory and acceleration problems involving charged particles moving in a uniform electric field.',
    detailedTerms: [
      {
        term: 'Uniform Electric Field',
        symbol: '$\\vec{E} = \\text{constant}$',
        unit: '$\\text{N/C}$ or $\\text{V/m}$',
        formulaLink: '$E = \\frac{\\Delta V}{d}$ between parallel plates',
        definition:
          'Region between large parallel plates where field magnitude and direction are constant everywhere.',
      },
      {
        term: 'Charge Acceleration in Uniform $\\vec{E}$',
        symbol: '$\\vec{a}$',
        unit: '$\\text{m/s}^2$',
        formulaLink: '$\\vec{F} = q\\vec{E} \\implies a = \\frac{|q|E}{m}$',
        definition:
          'Positive charge accelerates WITH $\\vec{E}$; negative electron accelerates OPPOSITE to $\\vec{E}$, mirroring 2D projectile kinematics.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Suspended Charged Oil Drop',
        difficulty: 'Standard',
        problem:
          'A tiny $1.0 \\times 10^{-14}\\text{ kg}$ oil drop carries $q = -4e$ ($-6.4 \\times 10^{-19}\\text{ C}$). What vertical electric field $E$ holds it stationary against gravity ($g = 9.8\\text{ m/s}^2$)?',
        solutionSteps: [
          'Balance upward electric force with downward weight: $|q|E = mg$.',
          '$E = \\frac{(1.0\\times 10^{-14})(9.8)}{6.4\\times 10^{-19}} \\approx 1.53 \\times 10^5\\text{ N/C}$ directed DOWNWARD (so negative $q$ is pushed UP).',
        ],
        finalAnswer: '$E \\approx 1.53 \\times 10^5\\text{ N/C}$ downward',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Inkjet / Electron Deflection Plate',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A particle ($m = 2.0\\times 10^{-10}\\text{ kg}$, $q = +4.0\\times 10^{-9}\\text{ C}$) enters a uniform $500\\text{ N/C}$ upward electric field horizontally at $v_x = 10\\text{ m/s}$ across a $0.20\\text{ m}$ plate. Find vertical deflection $y$.',
        solutionSteps: [
          'Transit time: $t = \\frac{L}{v_x} = \\frac{0.20}{10} = 0.020\\text{ s}$.',
          'Upward acceleration: $a_y = \\frac{qE}{m} = \\frac{(4.0\\times 10^{-9})(500)}{2.0\\times 10^{-10}} = 10,000\\text{ m/s}^2$.',
          'Deflection: $y = \\frac{1}{2}a_y t^2 = 0.5(10,000)(0.020)^2 = 2.0\\text{ m}$ (or $2.0\\text{ mm}$ if speed were $100\\times$ higher).',
        ],
        finalAnswer: '$a_y = 1.0\\times 10^4\\text{ m/s}^2$, $y = 2.0\\text{ m}$ upward',
      },
    ],
    commonMistakes: [
      'Moving a negative electron in the SAME direction as $\\vec{E}$—electrons experience $\\vec{F} = -e\\vec{E}$ opposite the arrows.',
    ],
  },
  'p3-5': {
    competencyCode: 'STEM_GP12EM-IIIb-17',
    learningCompetency:
      'Relate electric potential, electric potential energy, and work done by the electric field, and locate equipotential surfaces.',
    detailedTerms: [
      {
        term: 'Electric Potential (Voltage)',
        symbol: '$V$',
        unit: '$\\text{V}$ ($\\text{J/C}$)',
        formulaLink: '$V = \\frac{U_E}{q} = k\\frac{Q}{r}$ (scalar!)',
        definition:
          'Electric potential energy per unit charge; scalar quantity summed algebraically with $+$ and $-$ signs.',
      },
      {
        term: 'Potential Energy & Work Relation',
        symbol: '$\\Delta U_E$',
        unit: '$\\text{J}$ or $\\text{eV}$',
        formulaLink: '$\\Delta U_E = q\\,\\Delta V = -W_{\\text{field}}$',
        definition:
          'Change in electrostatic potential energy when moving charge $q$ across voltage difference $\\Delta V$; $1\\text{ eV} = 1.602\\times 10^{-19}\\text{ J}$.',
      },
      {
        term: 'Equipotential Surface',
        symbol: '$V = \\text{const}$',
        unit: '$\\text{V}$',
        formulaLink: 'Always perpendicular to $\\vec{E}$; $W_{\\text{along}} = 0$',
        definition:
          'Surface sharing identical voltage everywhere; moving any charge along an equipotential requires zero net electrostatic work.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Scalar Potential Cancellation of a Dipole',
        difficulty: 'Standard',
        problem:
          'A $+4.0\\text{ nC}$ charge sits at $x = -0.20\\text{ m}$ and a $-4.0\\text{ nC}$ charge sits at $x = +0.20\\text{ m}$. Find total voltage $V$ at the origin ($x = 0$) even though $\\vec{E} \\ne 0$.',
        solutionSteps: [
          'Voltage is a scalar, so add signed terms: $V = k\\frac{+4.0\\times 10^{-9}}{0.20} + k\\frac{-4.0\\times 10^{-9}}{0.20} = 0\\text{ V}$!',
        ],
        finalAnswer: '$V = 0\\text{ V}$ (whereas $\\vec{E} \\ne 0$)',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Electron Accelerated Across $500\\text{ V}$',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'An electron ($q = -1.60\\times 10^{-19}\\text{ C}$, $m = 9.11\\times 10^{-31}\\text{ kg}$) starts from rest and accelerates across a potential increase $\\Delta V = +500\\text{ V}$. Find kinetic energy gained (in $\\text{eV}$ and $\\text{J}$) and final speed.',
        solutionSteps: [
          'Kinetic energy gain: $K = |q|\\Delta V = 500\\text{ eV} = 500(1.60\\times 10^{-19}) = 8.00 \\times 10^{-17}\\text{ J}$.',
          'Equate to $\\frac{1}{2}mv^2$: $v = \\sqrt{\\frac{2(8.00\\times 10^{-17})}{9.11\\times 10^{-31}}} \\approx 1.33 \\times 10^7\\text{ m/s}$.',
        ],
        finalAnswer: '$K = 500\\text{ eV}$ ($8.00\\times 10^{-17}\\text{ J}$), $v \\approx 1.33 \\times 10^7\\text{ m/s}$',
      },
    ],
    commonMistakes: [
      'Using $\\vec{E} = 0$ to assume $V = 0$, or vice versa—inside a charged hollow conductor sphere $\\vec{E}=0$ while $V = kQ/R \\ne 0$!',
      'Using negative signs wrong in $V = kQ/r$: unlike $F$ and $E$, $V$ IS signed algebraically ($-$ charges lower $V$).',
    ],
  },
  'p3-6': {
    competencyCode: 'STEM_GP12EM-IIIe-38',
    learningCompetency:
      'Evaluate equivalent resistance, current, and voltage across resistors connected in series, parallel, and combination DC networks using Ohm’s law.',
    detailedTerms: [
      {
        term: 'Ohm’s Law',
        symbol: '$V = I\\,R$',
        unit: '$\\text{V} = \\text{A}\\cdot\\Omega$',
        formulaLink: '$I = \\frac{V}{R}$ (ohmic conductors at constant $T$)',
        definition:
          'Linear proportionality between voltage drop $V$ and current $I$ across a constant resistor $R$.',
      },
      {
        term: 'Series Resistors',
        symbol: '$R_{\\text{eq}}$',
        unit: '$\\Omega$',
        formulaLink: '$R_s = R_1 + R_2 + \\dots$ (same $I$, voltages add)',
        definition:
          'Single current loop where identical current flows through every element and total voltage splits proportionally to $R_i$.',
      },
      {
        term: 'Parallel Resistors',
        symbol: '$R_{\\text{eq}}$',
        unit: '$\\Omega$',
        formulaLink: '$\\frac{1}{R_p} = \\frac{1}{R_1} + \\frac{1}{R_2}$ (same $V$, currents add)',
        definition:
          'Branched junction where all branches share identical voltage and equivalent resistance is ALWAYS smaller than the smallest individual branch.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Series-Parallel Combo Reduction',
        difficulty: 'Standard',
        problem:
          'A $6.0\\,\\Omega$ and $12.0\\,\\Omega$ resistor are wired in parallel, and that pair is placed in series with a $4.0\\,\\Omega$ resistor across a $16\\text{ V}$ battery. Find total current.',
        solutionSteps: [
          'Parallel group: $R_p = \\frac{6 \\times 12}{6 + 12} = \\frac{72}{18} = 4.0\\,\\Omega$.',
          'Add series resistor: $R_{\\text{total}} = 4.0 + 4.0 = 8.0\\,\\Omega$.',
          'Total current: $I_{\\text{total}} = \\frac{16\\text{ V}}{8.0\\,\\Omega} = 2.0\\text{ A}$.',
        ],
        finalAnswer: '$R_{\\text{total}} = 8.0\\,\\Omega$, $I_{\\text{total}} = 2.0\\text{ A}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Branch Current & Household Breaker Limit',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'For Example 2 ($16\\text{ V}$ total, $I_{\\text{total}} = 2.0\\text{ A}$ through $4.0\\,\\Omega$ into parallel $6.0\\,\\Omega$ & $12.0\\,\\Omega$), find the voltage across the parallel pair and the current inside the $6.0\\,\\Omega$ branch.',
        solutionSteps: [
          'Series drop across $4.0\\,\\Omega$: $V_4 = (2.0\\text{ A})(4.0\\,\\Omega) = 8.0\\text{ V}$.',
          'Remaining voltage across parallel pair: $V_p = 16.0 - 8.0 = 8.0\\text{ V}$.',
          'Current through $6.0\\,\\Omega$: $I_6 = \\frac{8.0\\text{ V}}{6.0\\,\\Omega} \\approx 1.33\\text{ A}$ (and $I_{12} = 8/12 = 0.67\\text{ A}$, summing to $2.00\\text{ A}$!).',
        ],
        finalAnswer: '$V_p = 8.0\\text{ V}$, $I_6 = 1.33\\text{ A}$, $I_{12} = 0.67\\text{ A}$',
      },
    ],
    commonMistakes: [
      'Computing $1/R_p = 1/6 + 1/12 = 0.25$ and forgetting to take the reciprocal ($R_p = 1/0.25 = 4.0\\,\\Omega$) at the final step!',
      'Using full battery voltage across a parallel sub-branch that sits downstream of a series resistor.',
    ],
  },
  'p3-7': {
    competencyCode: 'STEM_GP12EM-IIIc-21',
    learningCompetency:
      'Deduce the effects of plate area, separation, and dielectrics on parallel-plate capacitance and calculate stored electric energy.',
    detailedTerms: [
      {
        term: 'Capacitance',
        symbol: '$C$',
        unit: '$\\text{F}$ ($\\text{C/V}$)',
        formulaLink: '$C = \\frac{Q}{V} = \\kappa \\varepsilon_0 \\frac{A}{d}$',
        definition:
          'Ability of conductors to store electric charge per volt; depends purely on geometry ($A, d$) and dielectric constant $\\kappa$, NOT applied voltage.',
      },
      {
        term: 'Dielectric Constant',
        symbol: '$\\kappa$',
        unit: 'Dimensionless ($\\ge 1$)',
        formulaLink: '$C = \\kappa\\,C_0$',
        definition:
          'Factor by which an insulating spacer between plates multiplies capacitance and raises breakdown protection.',
      },
      {
        term: 'Stored Electrostatic Energy',
        symbol: '$U_C$',
        unit: '$\\text{J}$',
        formulaLink: '$U_C = \\frac{1}{2}CV^2 = \\frac{1}{2}QV = \\frac{Q^2}{2C}$',
        definition:
          'Energy stored in the electric field between charged capacitor plates (camera flashes, defibrillators).',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Stored Energy in a Flash Capacitor',
        difficulty: 'Standard',
        problem:
          'A $100\\,\\mu\\text{F}$ camera flash capacitor is charged to $300\\text{ V}$. Find the stored charge $Q$ and energy $U_C$.',
        solutionSteps: [
          'Charge: $Q = C V = (100\\times 10^{-6})(300) = 0.030\\text{ C}$ ($30\\text{ mC}$).',
          'Energy: $U_C = \\frac{1}{2}CV^2 = 0.5(100\\times 10^{-6})(300)^2 = 4.50\\text{ J}$.',
        ],
        finalAnswer: '$Q = 30\\text{ mC}$, $U_C = 4.50\\text{ J}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Inserting a Dielectric (Isolated vs. Connected)',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'An air capacitor ($C_0 = 10\\text{ pF}$) is charged to $20\\text{ V}$ and then DISCONNECTED from the battery. A dielectric slab ($\\kappa = 4.0$) fills the gap. Find the new capacitance $C$ and new plate voltage $V$.',
        solutionSteps: [
          'New capacitance: $C = \\kappa C_0 = 4.0 \\times 10\\text{ pF} = 40\\text{ pF}$.',
          'Because the battery is disconnected, total charge stays locked at $Q = C_0 V_0 = (10\\text{ pF})(20\\text{ V}) = 200\\text{ pC}$.',
          'New voltage drops: $V = \\frac{Q}{C} = \\frac{200\\text{ pC}}{40\\text{ pF}} = 5.0\\text{ V}$ ($V_0/\\kappa$).',
        ],
        finalAnswer: '$C = 40\\text{ pF}$, $V = 5.0\\text{ V}$',
      },
    ],
    commonMistakes: [
      'Forgetting whether a battery remains connected (locks $V$, $Q$ rises) or disconnected (locks $Q$, $V$ drops) when altering $d$ or inserting $\\kappa$.',
    ],
  },
  'p3-8': {
    competencyCode: 'STEM_GP12EM-IIId-24',
    learningCompetency:
      'Determine the equivalent capacitance, stored charge, and voltage across capacitors wired in series and parallel.',
    detailedTerms: [
      {
        term: 'Series Capacitors (Reciprocal Rule)',
        symbol: '$C_{\\text{series}}$',
        unit: '$\\text{F}$',
        formulaLink: '$\\frac{1}{C_s} = \\frac{1}{C_1} + \\frac{1}{C_2}$ (identical $Q$, voltages add)',
        definition:
          'Opposite of resistor rules: series capacitors carry EQUAL charge $Q$ and yield a SMALLER total capacitance than any single capacitor in the chain.',
      },
      {
        term: 'Parallel Capacitors (Direct Sum)',
        symbol: '$C_{\\text{parallel}}$',
        unit: '$\\text{F}$',
        formulaLink: '$C_p = C_1 + C_2$ (identical $V$, charges add)',
        definition:
          'Effective plate areas add up in parallel, yielding LARGER capacitance while sharing identical battery voltage $V$.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Series Pair Voltage Division',
        difficulty: 'Standard',
        problem:
          'Two capacitors $C_1 = 3.0\\,\\mu\\text{F}$ and $C_2 = 6.0\\,\\mu\\text{F}$ are connected in series across a $12\\text{ V}$ battery. Find $C_{\\text{eq}}$, charge $Q$, and $V_1$.',
        solutionSteps: [
          '$C_{\\text{eq}} = \\frac{3.0 \\times 6.0}{3.0 + 6.0} = 2.0\\,\\mu\\text{F}$.',
          'Series charge on BOTH: $Q = C_{\\text{eq}} V = (2.0\\,\\mu\\text{F})(12\\text{ V}) = 24\\,\\mu\\text{C}$.',
          'Voltage on $C_1$: $V_1 = \\frac{24\\,\\mu\\text{C}}{3.0\\,\\mu\\text{F}} = 8.0\\text{ V}$ (leaving $4.0\\text{ V}$ on $C_2$).',
        ],
        finalAnswer: '$C_{\\text{eq}} = 2.0\\,\\mu\\text{F}$, $Q = 24\\,\\mu\\text{C}$, $V_1 = 8.0\\text{ V}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Parallel + Series Network',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A $4.0\\,\\mu\\text{F}$ and $8.0\\,\\mu\\text{F}$ capacitor in parallel are wired in series with a $6.0\\,\\mu\\text{F}$ capacitor across $24\\text{ V}$. Find equivalent capacitance and total energy stored.',
        solutionSteps: [
          'Parallel sum first: $C_p = 4.0 + 8.0 = 12.0\\,\\mu\\text{F}$.',
          'Combine in series with $6.0\\,\\mu\\text{F}$: $C_{\\text{eq}} = \\frac{12.0 \\times 6.0}{12.0 + 6.0} = 4.0\\,\\mu\\text{F}$.',
          'Total stored energy: $U = \\frac{1}{2}(4.0 \\times 10^{-6})(24)^2 = 1.152 \\times 10^{-3}\\text{ J}$ ($1.15\\text{ mJ}$).',
        ],
        finalAnswer: '$C_{\\text{eq}} = 4.0\\,\\mu\\text{F}$, $U = 1.15\\text{ mJ}$',
      },
    ],
    commonMistakes: [
      'Applying resistor addition ($C_1 + C_2$) to SERIES capacitors—capacitors are exact mathematical opposites of resistors for series/parallel!',
    ],
  },
  'p3-9': {
    competencyCode: 'STEM_GP12EM-IIIe-44',
    learningCompetency:
      'Solve quantitative DC circuit problems combining resistivity ($R = \\rho L/A$), Ohm’s law, electric power, and energy billing.',
    detailedTerms: [
      {
        term: 'Electrical Resistivity',
        symbol: '$\\rho$',
        unit: '$\\Omega\\cdot\\text{m}$',
        formulaLink: '$R = \\rho\\frac{L}{A}$',
        definition:
          'Intrinsic material opposition to current flow; longer wires raise $R$ while thicker cross-section $A$ lowers $R$.',
      },
      {
        term: 'Electric Power Formulas',
        symbol: '$P$',
        unit: '$\\text{W}$',
        formulaLink: '$P = I\\,V = I^2 R = \\frac{V^2}{R}$',
        definition:
          'Rate of electrical energy conversion into heat/light/work; $1\\text{ kWh} = 3.6\\text{ MJ}$.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Stretching a Copper Wire',
        difficulty: 'Standard',
        problem:
          'A uniform wire of resistance $4.0\\,\\Omega$ is drawn out to double its length ($2L$) while preserving volume so area halves ($A/2$). Find its new resistance.',
        solutionSteps: [
          'Apply $R = \\rho L / A$: doubling $L$ multiplies $R$ by $2$, and halving $A$ multiplies $R$ by another $2$.',
          '$R_{\\text{new}} = 4.0\\,\\Omega \\times 2 \\times 2 = 16.0\\,\\Omega$.',
        ],
        finalAnswer: '$R_{\\text{new}} = 16.0\\,\\Omega$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Meralco Appliance Cost & Current Draw',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A $1,100\\text{ W}$ electric rice cooker runs on a Philippine $220\\text{ V}$ outlet for $45\\text{ minutes}$ daily across $30\\text{ days}$. Find its operating current, hot resistance, and monthly kWh consumed.',
        solutionSteps: [
          'Current: $I = \\frac{P}{V} = \\frac{1100\\text{ W}}{220\\text{ V}} = 5.0\\text{ A}$.',
          'Resistance: $R = \\frac{V}{I} = \\frac{220}{5.0} = 44.0\\,\\Omega$.',
          'Total hours: $30 \\times 0.75\\text{ h} = 22.5\\text{ h}$; Energy $= 1.10\\text{ kW} \\times 22.5\\text{ h} = 24.75\\text{ kWh}$.',
        ],
        finalAnswer: '$I = 5.0\\text{ A}$, $R = 44.0\\,\\Omega$, $E = 24.75\\text{ kWh}$',
      },
    ],
    commonMistakes: [
      'Confusing density $\\rho$ with electrical resistivity $\\rho$, or forgetting to halve wire radius vs. cross-sectional area ($A = \\pi r^2$).',
    ],
  },
  'p3-10': {
    competencyCode: 'STEM_GP12EM-IIIg-52',
    learningCompetency:
      'Differentiate diamagnetic, paramagnetic, and ferromagnetic materials using magnetic domains and Curie temperature.',
    detailedTerms: [
      {
        term: 'Magnetic Domain',
        symbol: '$\\vec{B}_{\\text{domain}}$',
        unit: 'Microscopic aligned region',
        formulaLink: '$\\vec{B}_{\\text{net}} = \\vec{B}_0 + \\vec{B}_{\\text{domains}}$',
        definition:
          'Microscopic crystal cluster inside iron, cobalt, or nickel where atomic magnetic moments align parallel even without an external magnet.',
      },
      {
        term: 'Ferromagnetic vs. Diamagnetic / Paramagnetic',
        symbol: 'Fe, Ni, Co',
        unit: 'Strong attraction vs. weak',
        formulaLink: 'Curie temperature $T_C$ randomizes permanent magnetization',
        definition:
          'Ferromagnets amplify external magnetic fields hundreds of times via domain alignment and retain magnetism; diamagnets repel weakly; heating past $T_C$ destroys ferromagnetism.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Dropping or Heating a Bar Magnet',
        difficulty: 'Standard',
        problem:
          'Why does hammering a permanent steel magnet or heating it above its Curie temperature ($770^\\circ\\text{C}$ for iron) weaken its magnetic pull?',
        solutionSteps: [
          'Mechanical shock or thermal agitation jostles aligned magnetic domains back into random orientations.',
          'Net vector sum $\\sum \\vec{B}_{\\text{domains}}$ drops sharply toward zero even though individual iron atoms remain unchanged.',
        ],
        finalAnswer: 'Aligned magnetic domains randomize, reducing net external magnetic field',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Cutting a Magnet & Iron Core Solenoid',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'If you snap a bar magnet into 3 pieces AND slip an unmagnetized soft-iron core inside a current-carrying coil, what poles appear on the pieces and why does the coil field jump sharply?',
        solutionSteps: [
          'Every cut piece instantly forms a new North-South dipole pair (isolated magnetic monopoles never occur).',
          'Inside the coil, soft-iron domains align strongly with the coil’s field $\\vec{B}_0$, adding $\\vec{B}_{\\text{domains}}$ to create a powerful electromagnet.',
        ],
        finalAnswer: 'Three complete N-S dipoles form; iron domain alignment multiplies electromagnet strength',
      },
    ],
    commonMistakes: [
      'Believing breaking a bar magnet in half isolates a single North pole without a South pole.',
    ],
  },
  'p3-11': {
    competencyCode: 'STEM_GP12EM-IIIg-53',
    learningCompetency:
      'Describe Earth’s geomagnetic dipole, magnetic inclination/declination, magnetosphere protection, and animal magnetoreception.',
    detailedTerms: [
      {
        term: 'Geomagnetic Polarity Convention',
        symbol: '$B_{\\text{Earth}}$',
        unit: '$\\approx 25\\text{--}65\\,\\mu\\text{T}$',
        formulaLink: 'Geographic North hosts Earth’s magnetic SOUTH pole',
        definition:
          'Earth’s core geodynamo acts like a giant tilted dipole; a compass’s north-seeking pole points geographically north because opposite magnetic poles attract.',
      },
      {
        term: 'Magnetic Declination & Inclination',
        symbol: '$D, I$',
        unit: 'Degrees ($^\\circ$)',
        formulaLink: 'Declination = true-vs-magnetic north angle; Dip = tilt below horizon',
        definition:
          'Navigators correct compass bearings for declination and observe steeper vertical field dip near the poles vs. horizontal lines near the equator.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Magnetosphere Deflection of Solar Wind',
        difficulty: 'Standard',
        problem:
          'At Manila’s latitude ($14.6^\\circ\\text{ N}$), Earth’s field is roughly $40\\,\\mu\\text{T}$ directed nearly horizontally northward. Explain why incoming high-speed solar protons deflect sideways instead of hitting the equator.',
        solutionSteps: [
          'Incoming solar wind protons travel roughly downward/inward toward Earth, perpendicular to horizontal $\\vec{B}_{\\text{Earth}}$.',
          'Magnetic Lorentz force $\\vec{F} = q\\vec{v}\\times\\vec{B}$ pushes protons sideways into circular/helical Van Allen paths around Earth.',
        ],
        finalAnswer: 'Lorentz force $\\vec{F} = q\\vec{v}\\times\\vec{B}$ steers charged solar particles away from equatorial regions',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Compass Calibration Near True North',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A surveyor’s topographic map shows $2.5^\\circ\\text{ W}$ magnetic declination (compass needle points $2.5^\\circ$ west of True North). If a hiker wants to travel True East ($90.0^\\circ$), what magnetic compass bearing should they follow?',
        solutionSteps: [
          'Since magnetic north sits $2.5^\\circ$ west of True North, compass readings are $+2.5^\\circ$ higher clockwise.',
          'Magnetic bearing $= 90.0^\\circ + 2.5^\\circ = 92.5^\\circ$.',
        ],
        finalAnswer: '$92.5^\\circ$ magnetic bearing',
      },
    ],
    commonMistakes: [
      'Confusing geographic North Pole with a magnetic North pole—Earth’s north geographic region actually behaves magnetically as a South pole!',
    ],
  },
  'p3-12': {
    competencyCode: 'STEM_GP12EM-IIIh-56',
    learningCompetency:
      'Compute magnetic force magnitudes and directions (Right-Hand Rule) on moving charges and current-carrying conductors in uniform magnetic fields.',
    detailedTerms: [
      {
        term: 'Lorentz Magnetic Force on Charge',
        symbol: '$\\vec{F}_B$',
        unit: '$\\text{N}$',
        formulaLink: '$F = |q|vB\\sin\\theta$ (direction via Right-Hand Rule)',
        definition:
          'Force always perpendicular to both velocity $\\vec{v}$ and field $\\vec{B}$; does ZERO work ($\\vec{F}\\perp\\vec{v}$) so it bends paths into circles without changing speed.',
      },
      {
        term: 'Magnetic Force on Straight Wire',
        symbol: '$\\vec{F}_B$',
        unit: '$\\text{N}$',
        formulaLink: '$F = I L B \\sin\\theta$',
        definition:
          'Total sideways magnetic force on current $I$ over wire segment length $L$ inside external field $B$.',
      },
      {
        term: 'Cyclotron Circular Radius',
        symbol: '$r$',
        unit: '$\\text{m}$',
        formulaLink: '$r = \\frac{mv}{|q|B}$',
        definition:
          'Radius of circular orbit bent by uniform perpendicular $\\vec{B}$; basis of mass spectrometers.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Power Line Wire in Geomagnetic Field',
        difficulty: 'Standard',
        problem:
          'A $25\\text{ m}$ horizontal power cable carries $40\\text{ A}$ eastward through a $5.0 \\times 10^{-5}\\text{ T}$ northward horizontal magnetic field ($\\theta = 90^\\circ$). Find the magnetic force magnitude and direction.',
        solutionSteps: [
          'Magnitude: $F = I L B \\sin 90^\\circ = (40)(25)(5.0\\times 10^{-5}) = 0.050\\text{ N}$.',
          'Right-Hand Rule: fingers east ($I$), curl north ($B$) $\\implies$ thumb points UPWARD.',
        ],
        finalAnswer: '$F = 0.050\\text{ N}$ upward',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Mass Spectrometer Orbit Radius',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A proton ($m = 1.67\\times 10^{-27}\\text{ kg}$, $q = 1.60\\times 10^{-19}\\text{ C}$) enters a $0.50\\text{ T}$ perpendicular magnetic field at $v = 2.0\\times 10^6\\text{ m/s}$. Find its circular orbit radius $r$ and whether speed increases.',
        solutionSteps: [
          'Equate magnetic to centripetal force: $r = \\frac{mv}{qB} = \\frac{(1.67\\times 10^{-27})(2.0\\times 10^6)}{(1.60\\times 10^{-19})(0.50)} \\approx 0.0418\\text{ m}$ ($4.18\\text{ cm}$).',
          'Because $\\vec{F}_B \\perp \\vec{v}$ continuously, magnetic work is $0\\text{ J}$ and speed stays $2.0\\times 10^6\\text{ m/s}$.',
        ],
        finalAnswer: '$r \\approx 4.18\\text{ cm}$; speed remains constant',
      },
    ],
    commonMistakes: [
      'Thinking a stationary charge or a charge moving parallel to $\\vec{B}$ ($\\theta = 0^\\circ$) feels magnetic force—it is strictly ZERO!',
      'Using the Right-Hand Rule directly for an electron without reversing the final arrow.',
    ],
  },
  'p3-13': {
    competencyCode: 'STEM_GP12EM-IIIi-60',
    learningCompetency:
      'Use Ampère’s / Biot-Savart expressions to calculate magnetic fields of long straight current-carrying wires and solenoids.',
    detailedTerms: [
      {
        term: 'Permeability of Free Space',
        symbol: '$\\mu_0$',
        unit: '$4\\pi \\times 10^{-7}\\text{ T}\\cdot\\text{m/A}$',
        formulaLink: 'Sets magnetic field scale in vacuum/air',
        definition:
          'Fundamental vacuum magnetic constant linking electric currents to generated magnetic fields.',
      },
      {
        term: 'Long Straight Wire Field',
        symbol: '$B_{\\text{wire}}$',
        unit: '$\\text{T}$ (tesla)',
        formulaLink: '$B = \\frac{\\mu_0 I}{2\\pi r}$',
        definition:
          'Concentric circular field wrapping around a straight wire following the right-hand grip rule; decays as $1/r$.',
      },
      {
        term: 'Solenoid Interior Field',
        symbol: '$B_{\\text{sol}}$',
        unit: '$\\text{T}$',
        formulaLink: '$B = \\mu_0 n I = \\mu_0 \\frac{N}{L} I$',
        definition:
          'Nearly uniform axial magnetic field inside a tightly wound helical coil; depends on turns per meter $n = N/L$ and current $I$, NOT coil radius.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · MRI-Style Laboratory Solenoid',
        difficulty: 'Standard',
        problem:
          'A $0.40\\text{ m}$ solenoid has $N = 800$ turns carrying $I = 5.0\\text{ A}$. Compute the central magnetic field ($\\mu_0 = 4\\pi\\times 10^{-7}$).',
        solutionSteps: [
          'Turn density: $n = \\frac{800}{0.40\\text{ m}} = 2,000\\text{ turns/m}$.',
          'Field: $B = (4\\pi\\times 10^{-7})(2000)(5.0) = 4\\pi \\times 10^{-3} \\approx 1.26 \\times 10^{-2}\\text{ T}$ ($12.6\\text{ mT}$).',
        ],
        finalAnswer: '$B \\approx 12.6\\text{ mT}$ along solenoid axis',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Parallel Power Cables Cancellation Point',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'Two parallel wires $10\\text{ cm}$ apart carry $I_1 = 6.0\\text{ A}$ and $I_2 = 6.0\\text{ A}$ in the SAME direction. Find the net magnetic field at the midpoint between them.',
        solutionSteps: [
          'Right-hand grip rule: between the wires, Wire 1 points INTO page while Wire 2 points OUT of page.',
          'Since currents and distances ($r = 5\\text{ cm}$) are equal and directions opposite, fields cancel completely: $B_{\\text{net}} = 0\\text{ T}$!',
        ],
        finalAnswer: '$B_{\\text{net}} = 0\\text{ T}$ at the midpoint',
      },
    ],
    commonMistakes: [
      'Plugging total turn count $N$ instead of turn density $n = N/L$ into $B = \\mu_0 n I$.',
      'Assuming like currents repel—two parallel wires carrying current in the SAME direction ATTRACT each other!',
    ],
  },
  'p3-14': {
    competencyCode: 'STEM_GP12EM-IVa-1',
    learningCompetency:
      'Compute magnetic flux $\\Phi_B$ through a loop and calculate induced electromotive force (EMF) using Faraday’s law of induction.',
    detailedTerms: [
      {
        term: 'Magnetic Flux',
        symbol: '$\\Phi_B$',
        unit: '$\\text{Wb}$ ($\\text{T}\\cdot\\text{m}^2$)',
        formulaLink: '$\\Phi_B = B\\,A\\cos\\theta$ ($\\theta$ between $\\vec{B}$ and area normal $\\hat{n}$)',
        definition:
          'Measure of total magnetic field lines piercing perpendicularly through a coil surface.',
      },
      {
        term: 'Faraday’s Law of Induction',
        symbol: '$\\mathcal{E}$',
        unit: '$\\text{V}$',
        formulaLink: '$\\mathcal{E} = -N\\frac{\\Delta\\Phi_B}{\\Delta t}$',
        definition:
          'Induced voltage equals negative turn count times the time rate of CHANGE of magnetic flux—static constant flux induces ZERO EMF!',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Tilted Square Coil Flux',
        difficulty: 'Standard',
        problem:
          'A square loop of side $0.20\\text{ m}$ sits in a $0.50\\text{ T}$ field tilted so the loop’s face makes $30^\\circ$ with $\\vec{B}$ (meaning normal $\\hat{n}$ makes $\\theta = 60^\\circ$ with $\\vec{B}$). Find $\\Phi_B$.',
        solutionSteps: [
          'Area: $A = (0.20)^2 = 0.040\\text{ m}^2$.',
          'Use angle with NORMAL ($\\theta = 90^\\circ - 30^\\circ = 60^\\circ$): $\\Phi_B = (0.50)(0.040)\\cos 60^\\circ = 0.010\\text{ Wb}$.',
        ],
        finalAnswer: '$\\Phi_B = 0.010\\text{ Wb}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Rotating Loop Flux Collapse',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A $50$-turn circular coil ($A = 0.020\\text{ m}^2$) initially perpendicular to a $0.80\\text{ T}$ field rotates $90^\\circ$ until edge-on in $0.040\\text{ s}$. Find the average induced EMF.',
        solutionSteps: [
          'Initial flux: $\\Phi_i = (0.80)(0.020)\\cos 0^\\circ = 0.016\\text{ Wb}$; Final flux: $\\Phi_f = 0\\text{ Wb}$.',
          'Magnitude of EMF: $|\\mathcal{E}| = 50 \\times \\frac{|0 - 0.016|}{0.040} = 50 \\times 0.40 = 20.0\\text{ V}$.',
        ],
        finalAnswer: '$|\\mathcal{E}| = 20.0\\text{ V}$',
      },
    ],
    commonMistakes: [
      'Measuring $\\theta$ between $\\vec{B}$ and the wire plane instead of between $\\vec{B}$ and the perpendicular area NORMAL $\\hat{n}$ (switching $\\sin$ and $\\cos$!).',
      'Thinking a giant steady magnet held motionless inside a coil generates current—only CHANGING flux induces EMF.',
    ],
  },
  'p3-15': {
    competencyCode: 'STEM_GP12EM-IVa-4',
    learningCompetency:
      'Use Lenz’s law to predict the direction of induced current and justify why it reflects conservation of energy.',
    detailedTerms: [
      {
        term: 'Lenz’s Law',
        symbol: 'Minus sign in $-N\\frac{\\Delta\\Phi_B}{\\Delta t}$',
        unit: 'Direction rule',
        formulaLink: 'Induced $\\vec{B}_{\\text{ind}}$ opposes the CHANGE $\\Delta\\Phi_B$',
        definition:
          'Induced current always flows to create its own magnetic field opposing the flux increase or decrease that caused it.',
      },
      {
        term: 'Electromagnetic Braking',
        symbol: 'Conservation of Energy',
        unit: '$\\text{J}$',
        formulaLink: 'Mechanical push work $\\to$ induced $I^2 R$ electrical/thermal energy',
        definition:
          'If induced current aided flux change instead of opposing it, a magnet would self-accelerate into perpetual motion—violating energy conservation.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Approaching North Pole vs. Receding North Pole',
        difficulty: 'Standard',
        problem:
          'Looking down at a flat coil on a table, you push the North pole of a magnet downward toward the coil. Which direction does induced current flow (CW or CCW)? What happens when you pull it back up?',
        solutionSteps: [
          'Pushing North down increases downward flux; to oppose this increase, the coil generates an UPWARD North face $\\implies$ Counterclockwise (CCW) current.',
          'Pulling North up decreases downward flux; to oppose the loss, the coil generates a downward South face $\\implies$ Clockwise (CW) current.',
        ],
        finalAnswer: 'Pushing N in $\\to$ CCW; pulling N out $\\to$ CW',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Copper Pipe vs. PVC Pipe Magnet Drop',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A strong neodymium magnet falls in $0.4\\text{ s}$ through a $1\\text{ m}$ plastic PVC pipe, yet takes $4.5\\text{ s}$ through an identical thick copper pipe. Explain using Lenz’s law and energy conservation.',
        solutionSteps: [
          'As the magnet moves inside conducting copper, changing flux induces circular eddy currents around the pipe walls.',
          'By Lenz’s law, upper currents repel/brake the falling magnet upward while lower currents pull upward, converting gravitational PE gently into $I^2 R$ warmth in the copper.',
        ],
        finalAnswer: 'Induced eddy currents oppose motion via Lenz’s law, converting GPE to heat in copper',
      },
    ],
    commonMistakes: [
      'Thinking Lenz’s law says induced field opposes the EXISTING magnetic field $\\vec{B}$—it opposes the CHANGE $\\Delta\\Phi_B$ (so if flux is shrinking, induced $\\vec{B}$ reinforces it!).',
    ],
  },
  'p3-16': {
    competencyCode: 'STEM_GP12EM-IVa-5',
    learningCompetency:
      'Solve multi-step Faraday induction problems involving induced current, thermal power dissipation, and motional EMF ($\\mathcal{E} = B L v$).',
    detailedTerms: [
      {
        term: 'Motional EMF',
        symbol: '$\\mathcal{E}$',
        unit: '$\\text{V}$',
        formulaLink: '$\\mathcal{E} = B\\,L\\,v$ (sliding rod perpendicular to $\\vec{B}$)',
        definition:
          'Voltage induced across a straight conductor of length $L$ sliding at speed $v$ across magnetic field $B$.',
      },
      {
        term: 'Induced Current & Joule Heating',
        symbol: '$I_{\\text{ind}},\\, P_{\\text{ind}}$',
        unit: '$\\text{A},\\; \\text{W}$',
        formulaLink: '$I_{\\text{ind}} = \\frac{|\\mathcal{E}|}{R},\\; P = I_{\\text{ind}}^2 R = \\frac{\\mathcal{E}^2}{R}$',
        definition:
          'Current driven around a closed loop of resistance $R$ by induced EMF, matched exactly by mechanical push power $F_{\\text{push}}v$.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Airplane Wingtip Motional EMF',
        difficulty: 'Standard',
        problem:
          'A jet with wingspan $L = 30\\text{ m}$ flies horizontally at $v = 250\\text{ m/s}$ through a vertical component of Earth’s magnetic field $B = 5.0\\times 10^{-5}\\text{ T}$. What voltage develops across its wingtips?',
        solutionSteps: [
          'Apply $\\mathcal{E} = B L v = (5.0\\times 10^{-5})(30)(250)$.',
          'Compute: $\\mathcal{E} = 0.375\\text{ V}$.',
        ],
        finalAnswer: '$\\mathcal{E} = 0.375\\text{ V}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Ramping Field Coil & Thermal Energy',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A $20$-turn circular coil ($A = 0.050\\text{ m}^2$, total resistance $R = 4.0\\,\\Omega$) sits perpendicular to a uniform magnetic field ramping linearly from $0.20\\text{ T}$ to $1.00\\text{ T}$ over $0.40\\text{ s}$. Find induced current and total heat energy dissipated.',
        solutionSteps: [
          'Rate of flux change: $\\frac{\\Delta\\Phi}{\\Delta t} = \\frac{(1.00 - 0.20)(0.050)}{0.40} = 0.10\\text{ Wb/s}$.',
          'Induced EMF: $|\\mathcal{E}| = 20 \\times 0.10 = 2.0\\text{ V}$.',
          'Current: $I = \\frac{2.0}{4.0} = 0.50\\text{ A}$.',
          'Heat dissipated over $0.40\\text{ s}$: $E = I^2 R\\,t = (0.50)^2(4.0)(0.40) = 0.40\\text{ J}$.',
        ],
        finalAnswer: '$I = 0.50\\text{ A}$, $E_{\\text{heat}} = 0.40\\text{ J}$',
      },
    ],
    commonMistakes: [
      'Forgetting factor $N$ (number of wire turns) in Faraday’s law or omitting total loop resistance $R$ when computing induced current.',
    ],
  },
  'p3-17': {
    competencyCode: 'STEM_GP12EM-IVc-15',
    learningCompetency:
      'Contrast direct current (DC) and alternating current (AC), compute peak vs. RMS voltage/current, and explain why grids transmit AC.',
    detailedTerms: [
      {
        term: 'Root-Mean-Square (RMS) Value',
        symbol: '$V_{\\text{rms}},\\, I_{\\text{rms}}$',
        unit: '$\\text{V},\\; \\text{A}$',
        formulaLink: '$V_{\\text{rms}} = \\frac{V_{\\max}}{\\sqrt{2}} \\approx 0.707\\,V_{\\max}$',
        definition:
          'Effective DC-equivalent AC value delivering identical average thermal power; standard Philippine $220\\text{ V}$ wall outlets report $V_{\\text{rms}}$, meaning peak voltage hits $\\approx 311\\text{ V}$!',
      },
      {
        term: 'AC Grid Frequency',
        symbol: '$f$',
        unit: '$\\text{Hz}$ ($60\\text{ Hz}$ in PH)',
        formulaLink: '$v(t) = V_{\\max}\\sin(2\\pi f t)$',
        definition:
          'Cycles per second of sinusoidal polarity reversal ($60\\text{ Hz}$ means current reverses direction $120$ times every second).',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Philippine $220\\text{ V}$ Peak Voltage Safety',
        difficulty: 'Standard',
        problem:
          'A household socket supplies $V_{\\text{rms}} = 220\\text{ V}$ at $f = 60\\text{ Hz}$ to a $44\\,\\Omega$ kettle. Find peak voltage $V_{\\max}$, RMS current $I_{\\text{rms}}$, and peak current $I_{\\max}$.',
        solutionSteps: [
          'Peak voltage: $V_{\\max} = 220\\sqrt{2} \\approx 311\\text{ V}$.',
          'RMS current: $I_{\\text{rms}} = \\frac{220}{44} = 5.0\\text{ A}$.',
          'Peak current: $I_{\\max} = 5.0\\sqrt{2} \\approx 7.07\\text{ A}$.',
        ],
        finalAnswer: '$V_{\\max} \\approx 311\\text{ V}$, $I_{\\text{rms}} = 5.0\\text{ A}$, $I_{\\max} \\approx 7.07\\text{ A}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Why Grids Step Up AC Transmission Voltage',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A power plant delivers $P = 20\\text{ MW}$ through transmission lines of total resistance $R = 5.0\\,\\Omega$. Compare cable $I^2 R$ power loss when transmitted at $20\\text{ kV}$ vs. $200\\text{ kV}$.',
        solutionSteps: [
          'At $20\\text{ kV}$: $I_1 = \\frac{20\\times 10^6}{20\\times 10^3} = 1,000\\text{ A} \\implies P_{\\text{loss},1} = (1000)^2(5.0) = 5.0\\text{ MW}$ ($25\\%$ wasted!).',
          'At $200\\text{ kV}$ ($10\\times$ higher $V$): $I_2 = 100\\text{ A} \\implies P_{\\text{loss},2} = (100)^2(5.0) = 0.050\\text{ MW}$ ($100\\times$ less loss!).',
        ],
        finalAnswer: '$5.0\\text{ MW}$ loss at $20\\text{ kV}$ vs. $0.050\\text{ MW}$ at $200\\text{ kV}$',
      },
    ],
    commonMistakes: [
      'Using peak voltage $V_{\\max}$ instead of $V_{\\text{rms}}$ in $P_{\\text{avg}} = V_{\\text{rms}}^2/R$ (gives twice the true average power!).',
    ],
  },
  'p3-18': {
    competencyCode: 'STEM_GP12EM-IVb-12',
    learningCompetency:
      'Explain the operating principles of DC motors, AC generators, and step-up/step-down transformers using Lorentz force and Faraday induction.',
    detailedTerms: [
      {
        term: 'Ideal Transformer Equation',
        symbol: '$\\frac{V_s}{V_p} = \\frac{N_s}{N_p}$',
        unit: 'Turns ratio',
        formulaLink: '$V_p I_p = V_s I_s \\implies \\frac{I_s}{I_p} = \\frac{N_p}{N_s}$',
        definition:
          'Alternating primary current creates oscillating core flux that induces proportional secondary voltage; stepping voltage up lowers secondary current proportionally.',
      },
      {
        term: 'Motor vs. Generator Energy Conversion',
        symbol: 'Motor / Generator',
        unit: 'Electrical $\\leftrightarrow$ Mechanical',
        formulaLink: 'Motor: $\\vec{F} = I\\vec{L}\\times\\vec{B}$; Generator: $\\mathcal{E} = N B A \\omega \\sin(\\omega t)$',
        definition:
          'Electric motors convert electrical input to mechanical torque, while generators spin coils in magnetic fields to induce electrical output.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Phone Charger Step-Down Transformer',
        difficulty: 'Standard',
        problem:
          'A charger steps $V_p = 220\\text{ V}$ AC down to $V_s = 11\\text{ V}$ AC using $N_p = 1,000$ primary turns. Find $N_s$, and if secondary draws $I_s = 2.0\\text{ A}$, find ideal primary current $I_p$.',
        solutionSteps: [
          'Turns ratio: $N_s = N_p \\frac{V_s}{V_p} = 1000 \\times \\frac{11}{220} = 50\\text{ turns}$.',
          'Power balance ($V_p I_p = V_s I_s$): $I_p = \\frac{(11)(2.0)}{220} = 0.10\\text{ A}$.',
        ],
        finalAnswer: '$N_s = 50\\text{ turns}$, $I_p = 0.10\\text{ A}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Why Transformers Fail on Steady DC',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A student wires a $12\\text{ V}$ car battery directly to a step-up transformer ($N_s = 10 N_p$). What steady secondary voltage appears after the current settles, and why?',
        solutionSteps: [
          'Once DC current reaches steady constant value, magnetic flux $\\Phi_B$ inside the iron core stops changing ($\\Delta\\Phi_B / \\Delta t = 0$).',
          'By Faraday’s law ($\\mathcal{E} = -N\\Delta\\Phi_B/\\Delta t$), steady secondary output voltage is $0\\text{ V}$ (and excessive DC current can overheat the primary winding!).',
        ],
        finalAnswer: '$0\\text{ V}$ steady secondary voltage (transformers require AC / changing flux)',
      },
    ],
    commonMistakes: [
      'Writing $I_s/I_p = N_s/N_p$ directly—current ratio is INVERSE ($N_p/N_s$) so energy $P = IV$ is conserved!',
    ],
  },
  'p3-19': {
    competencyCode: 'STEM_GP12EM-IVc-18',
    learningCompetency:
      'Analyze modern applications of electromagnetic induction including induction stoves, Qi wireless charging, Maglev/train eddy-current brakes, and electric guitar pickups.',
    detailedTerms: [
      {
        term: 'Eddy Currents',
        symbol: '$I_{\\text{eddy}}$',
        unit: '$\\text{A}$',
        formulaLink: 'Induced loops inside bulk metal $\\implies$ heating or Lenz drag ($F_{\\text{eddy}}\\propto v$)',
        definition:
          'Swirling currents induced inside solid metal sheets exposed to changing magnetic fields; harnessed for induction cooking and smooth wear-free train brakes, or minimized using laminated steel transformer cores.',
      },
      {
        term: 'Resonant Inductive Coupling',
        symbol: '$M$',
        unit: '$\\text{H}$ (henry)',
        formulaLink: 'Air-core AC primary coil induces voltage in phone receiver coil',
        definition:
          'Contactless power transfer across millimeters of air using high-frequency oscillating magnetic flux.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Induction Stove Pan Selection',
        difficulty: 'Standard',
        problem:
          'An induction stove top stays cool to a bare hand yet boils water rapidly in a cast-iron skillet, while an aluminum pan barely heats. Explain the physics of both effects.',
        solutionSteps: [
          'High-frequency AC ($\\sim 25\\text{ kHz}$) under the ceramic glass creates rapidly oscillating $\\vec{B}$ that induces strong eddy currents ONLY inside nearby electrically conducting pans—leaving the glass insulator cool.',
          'Ferromagnetic cast iron/magnetic steel has higher electrical resistivity and magnetic hysteresis losses than low-resistance aluminum, converting induced currents rapidly into heat.',
        ],
        finalAnswer: 'Alternating flux induces $I_{\\text{eddy}}^2 R$ heat directly inside ferromagnetic cookware',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Laminated Cores vs. Solid Iron Blocks',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'Why are transformer and motor cores built from stacks of thin varnished steel sheets ("laminations") instead of one solid iron block? How does slicing into $10$ thin insulated layers affect core heat loss?',
        solutionSteps: [
          'Thin insulating varnish breaks up wide eddy-current loops into tiny narrow paths with much higher effective resistance and smaller induced EMF per loop.',
          'Core $I_{\\text{eddy}}^2 R$ thermal losses drop dramatically (scaling roughly as $1/N_{\\text{layers}}^2$), keeping transformers cool and above $95\\%$ efficient.',
        ],
        finalAnswer: 'Insulated laminations break up wide eddy loops, slashing $I^2 R$ core heating',
      },
    ],
    commonMistakes: [
      'Thinking an induction stove heats like a hotplate coil—the cooktop warms only secondarily from contact with the hot pot bottom.',
    ],
  },
};
