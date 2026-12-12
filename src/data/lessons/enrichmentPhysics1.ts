import type { LessonDepedEnrichment } from './depedStandards';

export const ENRICHMENT_PHYSICS_1: Record<string, LessonDepedEnrichment> = {
  '1.1': {
    competencyCode: 'STEM_GP12EU-Ia-1',
    learningCompetency:
      'Relate physics principles, scientific models, and physical quantities to Philippine STEM careers, technology, and community disaster readiness.',
    detailedTerms: [
      {
        term: 'Physics',
        symbol: '—',
        unit: 'All SI units',
        formulaLink: 'Connects motion, energy, fields, and waves',
        definition:
          'The fundamental natural science investigating matter, energy, forces, space, and time to establish predictive quantitative laws.',
      },
      {
        term: 'Energy',
        symbol: '$E$',
        unit: '$\\text{J}$ (joule)',
        formulaLink: '$E = P\\,t,\\; E = mc^2$',
        definition:
          'Scalar capacity of a physical system to perform mechanical work or transfer thermal/radiant heat; $1\\text{ J} = 1\\text{ kg}\\cdot\\text{m}^2/\\text{s}^2$.',
      },
      {
        term: 'Power',
        symbol: '$P$',
        unit: '$\\text{W}$ (watt)',
        formulaLink: '$P = \\frac{E}{t} = \\frac{W}{t}$',
        definition:
          'Time rate at which energy is converted or transferred across a circuit, engine, or solar array ($1\\text{ W} = 1\\text{ J/s}$).',
      },
      {
        term: 'Scientific Model',
        symbol: '—',
        unit: 'Dimensionless',
        formulaLink: '$v = \\frac{\\Delta x}{\\Delta t}$ (idealized point particle)',
        definition:
          'Simplified physical, graphical, or mathematical idealization (e.g., frictionless track or point mass) used to predict real system behavior within known limits.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · PAGASA Typhoon Wind Travel Estimate',
        difficulty: 'Standard',
        problem:
          'A typhoon eyewall moves steadily westward over the Philippine Sea at $v = 22\\text{ km/h}$ toward Bicol, which is $\\Delta x = 330\\text{ km}$ away. Using the average-velocity model $v = \\Delta x / \\Delta t$, how many hours until landfall?',
        solutionSteps: [
          'Rearrange the kinematic rate equation for time: $\\Delta t = \\frac{\\Delta x}{v}$.',
          'Substitute consistent units ($\\text{km}$ and $\\text{km/h}$): $\\Delta t = \\frac{330\\text{ km}}{22\\text{ km/h}}$.',
          'Compute: $\\Delta t = 15\\text{ h}$.',
        ],
        finalAnswer: '$\\Delta t = 15\\text{ hours}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Geothermal Plant Output',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A geothermal turbine unit in Leyte converts thermal steam energy into $P = 55\\text{ MW}$ of continuous electrical power. How much electrical energy in gigajoules ($\\text{GJ}$) does it supply to the Visayas grid during a $12\\text{-hour}$ shift?',
        solutionSteps: [
          'Convert megawatts to watts: $P = 55\\text{ MW} = 5.5 \\times 10^7\\text{ W}$.',
          'Convert hours to SI seconds: $t = 12\\text{ h} \\times 3600\\text{ s/h} = 4.32 \\times 10^4\\text{ s}$.',
          'Compute $E = P\\,t = (5.5 \\times 10^7\\text{ W})(4.32 \\times 10^4\\text{ s}) = 2.376 \\times 10^{12}\\text{ J}$.',
          'Divide by $10^9\\text{ J/GJ}$: $E = 2376\\text{ GJ}$ (or $2.38 \\times 10^3\\text{ GJ}$).',
        ],
        finalAnswer: '$E = 2,376\\text{ GJ}$',
      },
    ],
    commonMistakes: [
      'Multiplying kilowatts directly by hours and writing "J" instead of converting $\\text{kW}\\to\\text{W}$ and $\\text{h}\\to\\text{s}$ first ($1\\text{ kWh} = 3.6\\text{ MJ}$).',
      'Confusing Energy ($\\text{J}$, total amount) with Power ($\\text{W} = \\text{J/s}$, delivery rate).',
    ],
  },
  '1.2': {
    competencyCode: 'STEM_GP12KIN-Ib-12',
    learningCompetency:
      'Design simple classroom 1D and 2D translational motion experiments and compute average velocity and displacement vectors.',
    detailedTerms: [
      {
        term: 'Translational Motion',
        symbol: '$\\vec{r}(t)$',
        unit: '$\\text{m}$',
        formulaLink: '$\\vec{r}(t) = x(t)\\hat{i} + y(t)\\hat{j}$',
        definition:
          'Motion in which every particle of a body undergoes identical parallel displacement over the same time interval without pure rotation.',
      },
      {
        term: 'One-Dimensional (1D) Motion',
        symbol: '$x(t)$',
        unit: '$\\text{m}$',
        formulaLink: '$v_{\\text{avg}} = \\frac{x_f - x_i}{t_f - t_i}$',
        definition:
          'Translational motion constrained along a single axis where direction is completely represented by a positive ($+$) or negative ($-$) sign.',
      },
      {
        term: 'Two-Dimensional (2D) Position Vector',
        symbol: '$\\vec{r}$',
        unit: '$\\text{m}$',
        formulaLink: '$|\\Delta\\vec{r}| = \\sqrt{\\Delta x^2 + \\Delta y^2}$',
        definition:
          'Vector pointing from the chosen origin $(0,0)$ to an object’s instantaneous $(x,y)$ coordinates on a plane.',
      },
      {
        term: 'Reaction-Time Error',
        symbol: '$\\delta t$',
        unit: '$\\text{s}$',
        formulaLink: 'Mitigated via repeated trials ($\\ge 3$ runs)',
        definition:
          'Random human delay ($\\approx 0.15\\text{--}0.25\\text{ s}$) between seeing an event and pressing a manual stopwatch.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · 2D Tabletop Coin Lab',
        difficulty: 'Standard',
        problem:
          'A slider puck starts at origin $(0,0)$ on graphing paper and reaches $(x = 0.80\\text{ m},\\, y = 0.60\\text{ m})$ after $\\Delta t = 2.0\\text{ s}$. Find its displacement magnitude and average speed along the straight path.',
        solutionSteps: [
          'Calculate straight-line displacement magnitude: $|\\Delta\\vec{r}| = \\sqrt{(0.80)^2 + (0.60)^2} = \\sqrt{0.64 + 0.36} = 1.00\\text{ m}$.',
          'Divide by elapsed time: $v_{\\text{avg}} = \\frac{1.00\\text{ m}}{2.0\\text{ s}} = 0.50\\text{ m/s}$.',
        ],
        finalAnswer: '$|\\Delta\\vec{r}| = 1.00\\text{ m}$, $v_{\\text{avg}} = 0.50\\text{ m/s}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Smartphone Video Frame Timing',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A Grade 12 student films a rolling marble at $60\\text{ fps}$ ($1\\text{ frame} = 1/60\\text{ s}$). Between frame $12$ and frame $72$, the marble travels from $x_i = 0.15\\text{ m}$ to $x_f = 1.35\\text{ m}$. Compute the marble’s average velocity.',
        solutionSteps: [
          'Find displacement: $\\Delta x = 1.35\\text{ m} - 0.15\\text{ m} = 1.20\\text{ m}$.',
          'Compute elapsed frames: $\\Delta N = 72 - 12 = 60\\text{ frames}$.',
          'Convert frames to seconds: $\\Delta t = \\frac{60}{60\\text{ fps}} = 1.00\\text{ s}$.',
          'Average velocity: $v_{\\text{avg}} = \\frac{1.20\\text{ m}}{1.00\\text{ s}} = +1.20\\text{ m/s}$.',
        ],
        finalAnswer: '$v_{\\text{avg}} = +1.20\\text{ m/s}$',
      },
    ],
    commonMistakes: [
      'Mixing up distance traveled along a curved path with net straight-line displacement $|\\Delta\\vec{r}|$.',
      'Dividing $\\Delta x$ by frame number instead of elapsed time $\\Delta t = \\Delta N / \\text{fps}$.',
    ],
  },
  '1.3': {
    competencyCode: 'STEM_GP12EU-Ia-2',
    learningCompetency:
      'Solve measurement problems involving conversion of units and expression of quantities in scientific notation using the 7 SI base quantities.',
    detailedTerms: [
      {
        term: 'Fundamental (SI Base) Quantities',
        symbol: '$\\text{m, kg, s, A, K, mol, cd}$',
        unit: '7 Base Units',
        formulaLink: 'Building blocks of all physical dimensions',
        definition:
          'The seven mutually independent quantities—length, mass, time, electric current, temperature, amount of substance, luminous intensity—defined by fixed universal constants.',
      },
      {
        term: 'Derived Quantity',
        symbol: 'e.g., $F, P, E$',
        unit: 'Products/ratios of base units',
        formulaLink: '$1\\text{ N} = 1\\text{ kg}\\cdot\\text{m}\\cdot\\text{s}^{-2}$',
        definition:
          'Any physical quantity algebraically constructed by multiplying or dividing base quantities (force, velocity, pressure, energy).',
      },
      {
        term: 'Dimensional Analysis',
        symbol: '$[L], [M], [T]$',
        unit: 'Dimension brackets',
        formulaLink: '$[v]^2/[a] = (L/T)^2 / (L/T^2) = [L]$',
        definition:
          'Verification method checking that both sides of an equation and every summed term share identical physical dimensions.',
      },
      {
        term: 'SI Metric Prefixes',
        symbol: '$\\text{G, M, k, m, }\\mu\\text{, n}$',
        unit: 'Powers of $10$',
        formulaLink: '$1\\text{ km} = 10^3\\text{ m},\\; 1\\text{ mm} = 10^{-3}\\text{ m}$',
        definition:
          'Standard decimal multipliers from $10^{-12}$ (pico) to $10^{12}$ (tera) allowing compact expression of extreme scales.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Dimensional Check of Kinetic Energy',
        difficulty: 'Standard',
        problem:
          'Verify dimensionally that $K = \\frac{1}{2}mv^2$ has the same SI base units as work $W = Fd$, where $F = ma$.',
        solutionSteps: [
          'For kinetic energy: $[K] = [m][v]^2 = \\text{kg}\\cdot(\\text{m}/\\text{s})^2 = \\text{kg}\\cdot\\text{m}^2\\cdot\\text{s}^{-2}$.',
          'For force: $[F] = [m][a] = \\text{kg}\\cdot\\text{m}\\cdot\\text{s}^{-2}$.',
          'For work: $[W] = [F][d] = (\\text{kg}\\cdot\\text{m}\\cdot\\text{s}^{-2})(\\text{m}) = \\text{kg}\\cdot\\text{m}^2\\cdot\\text{s}^{-2}$. Both match!',
        ],
        finalAnswer: '$[K] = [W] = \\text{kg}\\cdot\\text{m}^2\\cdot\\text{s}^{-2} = \\text{J}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Compound Speed & Pressure Conversion',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'Express a highway speed of $90\\text{ km/h}$ in $\\text{m/s}$, and convert a blood pressure of $120\\text{ mmHg}$ ($1\\text{ mmHg} = 133.3\\text{ Pa}$) into kilopascals ($\\text{kPa}$).',
        solutionSteps: [
          'Speed: $90\\frac{\\text{km}}{\\text{h}} \\times \\frac{1000\\text{ m}}{1\\text{ km}} \\times \\frac{1\\text{ h}}{3600\\text{ s}} = \\frac{90}{3.6} = 25.0\\text{ m/s}$.',
          'Pressure in $\\text{Pa}$: $120 \\times 133.3\\text{ Pa} = 15,996\\text{ Pa}$.',
          'Convert to $\\text{kPa}$: $15,996\\text{ Pa} / 1000 \\approx 16.0\\text{ kPa}$.',
        ],
        finalAnswer: '$25.0\\text{ m/s}$ and $16.0\\text{ kPa}$',
      },
    ],
    commonMistakes: [
      'Dividing instead of multiplying when converting $\\text{km/h} \\to \\text{m/s}$ (shortcut: always divide $\\text{km/h}$ by $3.6$ to get $\\text{m/s}$).',
      'Forgetting to square or cube conversion factors for area and volume ($1\\text{ m}^2 = 10^4\\text{ cm}^2$, NOT $10^2\\text{ cm}^2$).',
    ],
  },
  '1.4': {
    competencyCode: 'STEM_GP12EU-Ia-3',
    learningCompetency:
      'Differentiate accuracy from precision and estimate uncertainty of a derived quantity from multiple measurements.',
    detailedTerms: [
      {
        term: 'Accuracy vs. Precision',
        symbol: '$\\bar{x}$ vs. $\\sigma$',
        unit: 'Same as measured quantity',
        formulaLink: '$\\text{\\% error} = \\frac{|\\bar{x} - x_{\\text{true}}|}{x_{\\text{true}}}\\times 100\\%$',
        definition:
          'Accuracy measures closeness of the mean to the true/accepted value (low systematic error); precision measures repeatability or tight clustering among trials (low random scatter).',
      },
      {
        term: 'Random vs. Systematic Error',
        symbol: '$\\Delta x$',
        unit: 'Unit of measurement',
        formulaLink: 'Reported as $x = \\bar{x} \\pm \\Delta x$',
        definition:
          'Random error causes unpredictable high/low fluctuations reduced by averaging more trials; systematic error shifts every reading consistently due to miscalibration or zero-offset.',
      },
      {
        term: 'Significant Figures',
        symbol: 'SF',
        unit: 'Digit precision',
        formulaLink: 'Result SF $\\le$ least precise factor',
        definition:
          'All reliably measured digits plus one estimated uncertain digit; guides proper rounding in lab reports.',
      },
      {
        term: 'Percent Error & Variance Spread',
        symbol: '$\\%\\text{E}$',
        unit: '$\\%$',
        formulaLink: '$\\Delta x_{\\text{range}} = \\frac{x_{\\max} - x_{\\min}}{2}$',
        definition:
          'Relative deviation between experimental value and standard value, or half-range uncertainty across repeated student trials.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Reporting Multiple Lab Trials ($\\bar{x} \\pm \\Delta x$)',
        difficulty: 'Standard',
        problem:
          'Four trials measuring pendulum period yield $2.01\\text{ s}$, $2.05\\text{ s}$, $1.99\\text{ s}$, and $2.03\\text{ s}$. Express the result as $\\bar{T} \\pm \\Delta T$ using half-range uncertainty.',
        solutionSteps: [
          'Mean: $\\bar{T} = \\frac{2.01 + 2.05 + 1.99 + 2.03}{4} = 2.02\\text{ s}$.',
          'Half-range uncertainty: $\\Delta T = \\frac{T_{\\max} - T_{\\min}}{2} = \\frac{2.05 - 1.99}{2} = 0.03\\text{ s}$.',
          'Combine in standard DepEd lab notation: $T = (2.02 \\pm 0.03)\\text{ s}$.',
        ],
        finalAnswer: '$T = (2.02 \\pm 0.03)\\text{ s}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Propagating Uncertainty in Area',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A student measures a copper plate as $L = (10.0 \\pm 0.2)\\text{ cm}$ and $W = (5.0 \\pm 0.1)\\text{ cm}$. Calculate the area $A$ and its fractional/absolute uncertainty $\\Delta A$.',
        solutionSteps: [
          'Nominal area: $A = L \\times W = 10.0 \\times 5.0 = 50.0\\text{ cm}^2$.',
          'Sum relative uncertainties: $\\frac{\\Delta A}{A} = \\frac{\\Delta L}{L} + \\frac{\\Delta W}{W} = \\frac{0.2}{10.0} + \\frac{0.1}{5.0} = 0.02 + 0.02 = 0.04$ ($4\\%$).',
          'Absolute uncertainty: $\\Delta A = 0.04 \\times 50.0\\text{ cm}^2 = 2.0\\text{ cm}^2$.',
        ],
        finalAnswer: '$A = (50 \\pm 2)\\text{ cm}^2$',
      },
    ],
    commonMistakes: [
      'Adding absolute uncertainties directly when multiplying ($0.2 + 0.1$) instead of adding fractional/percentage uncertainties.',
      'Writing extra calculator decimals beyond significant figures when rounding $\\bar{x}$ to match $\\Delta x$’s decimal place.',
    ],
  },
  '1.5': {
    competencyCode: 'STEM_GP12KIN-Ib-14',
    learningCompetency:
      'Convert verbal descriptions of physical situations involving uniform acceleration in one dimension into mathematical descriptions of displacement, velocity, and acceleration.',
    detailedTerms: [
      {
        term: 'Displacement',
        symbol: '$\\Delta x$',
        unit: '$\\text{m}$',
        formulaLink: '$\\Delta x = x_f - x_i$',
        definition:
          'Vector change from initial position to final position; can be positive, negative, or zero even if total distance is large.',
      },
      {
        term: 'Average vs. Instantaneous Velocity',
        symbol: '$v_{\\text{avg}},\\, v(t)$',
        unit: '$\\text{m/s}$',
        formulaLink: '$v_{\\text{avg}} = \\frac{\\Delta x}{\\Delta t},\\; v(t) = \\frac{dx}{dt}$',
        definition:
          'Average velocity spans a finite interval $\\Delta t$, whereas instantaneous velocity is speed plus direction at a single instant.',
      },
      {
        term: 'Acceleration',
        symbol: '$a$',
        unit: '$\\text{m/s}^2$',
        formulaLink: '$a_{\\text{avg}} = \\frac{v_f - v_i}{\\Delta t}$',
        definition:
          'Rate of change of velocity; negative acceleration means acceleration points in the negative direction—it speeds an object up if velocity is also negative!',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Round-Trip Jeepney Displacement vs. Distance',
        difficulty: 'Standard',
        problem:
          'A commuter rides a tricycle $+600\\text{ m}$ east to a store, then rides $-200\\text{ m}$ west back toward home in a total time of $80\\text{ s}$. Find average speed and average velocity.',
        solutionSteps: [
          'Total distance: $d = 600 + 200 = 800\\text{ m}$, so average speed $= \\frac{800\\text{ m}}{80\\text{ s}} = 10.0\\text{ m/s}$.',
          'Net displacement: $\\Delta x = +600 - 200 = +400\\text{ m}$ east.',
          'Average velocity: $v_{\\text{avg}} = \\frac{+400\\text{ m}}{80\\text{ s}} = +5.0\\text{ m/s}$ east.',
        ],
        finalAnswer: 'Average speed $= 10.0\\text{ m/s}$, Average velocity $= +5.0\\text{ m/s}$ east',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Sign of Acceleration When Reversing',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'An MRT train moving west ($-x$ direction) at $-18\\text{ m/s}$ accelerates uniformly to $-6\\text{ m/s}$ in $4.0\\text{ s}$. Find its acceleration and state whether it is speeding up or slowing down.',
        solutionSteps: [
          'Compute $a = \\frac{v_f - v_i}{\\Delta t} = \\frac{-6 - (-18)}{4.0} = \\frac{+12}{4.0} = +3.0\\text{ m/s}^2$.',
          'Compare signs: $v$ is negative (west) while $a$ is positive (east).',
          'Because acceleration opposes velocity, speed drops from $18\\text{ m/s}$ to $6\\text{ m/s}$—the train is slowing down despite $+3.0\\text{ m/s}^2$!',
        ],
        finalAnswer: '$a = +3.0\\text{ m/s}^2$ (eastward), slowing down',
      },
    ],
    commonMistakes: [
      'Assuming negative acceleration always means "slowing down"—an object speeds up whenever $v$ and $a$ share the same sign.',
      'Averaging two speeds with $(v_1 + v_2)/2$ when equal distances (not equal times) were traveled.',
    ],
  },
  '1.6': {
    competencyCode: 'STEM_GP12KIN-Ib-15',
    learningCompetency:
      'Construct and interpret displacement-time, velocity-time, and acceleration-time graphs for 1D motion.',
    detailedTerms: [
      {
        term: 'Slope of $x$-$t$ Graph',
        symbol: '$\\frac{\\Delta x}{\\Delta t}$',
        unit: '$\\text{m/s}$',
        formulaLink: '$v = \\text{slope of } x\\text{-}t$',
        definition:
          'Steeper positive slope means faster forward motion; zero horizontal line means object is at rest; curved parabola indicates non-zero acceleration.',
      },
      {
        term: 'Slope of $v$-$t$ Graph',
        symbol: '$\\frac{\\Delta v}{\\Delta t}$',
        unit: '$\\text{m/s}^2$',
        formulaLink: '$a = \\text{slope of } v\\text{-}t$',
        definition:
          'Constant straight-line slope represents uniform acceleration; horizontal $v$-$t$ line indicates zero acceleration (constant velocity).',
      },
      {
        term: 'Signed Area Under $v$-$t$ Graph',
        symbol: '$\\int v\\,dt$',
        unit: '$\\text{m}$',
        formulaLink: '$\\Delta x = \\text{Area}(v\\text{-}t)$',
        definition:
          'Geometric area bounded between the $v$-$t$ curve and the time axis equals net displacement (areas below $v=0$ count as negative displacement).',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Trapezoidal $v$-$t$ Displacement',
        difficulty: 'Standard',
        problem:
          'A car’s $v$-$t$ graph climbs linearly from $0$ to $12\\text{ m/s}$ in $3\\text{ s}$, stays flat at $12\\text{ m/s}$ for $5\\text{ s}$, and drops linearly to $0$ in $2\\text{ s}$. Find total displacement.',
        solutionSteps: [
          'Phase 1 triangle area: $A_1 = \\frac{1}{2}(3)(12) = 18\\text{ m}$.',
          'Phase 2 rectangle area: $A_2 = 5 \\times 12 = 60\\text{ m}$.',
          'Phase 3 triangle area: $A_3 = \\frac{1}{2}(2)(12) = 12\\text{ m}$.',
          'Sum displacements: $\\Delta x = 18 + 60 + 12 = 90\\text{ m}$.',
        ],
        finalAnswer: '$\\Delta x = 90\\text{ m}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Direction Reversal on $v$-$t$',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'An object has $v(t) = +6 - 2t$ (in $\\text{m/s}$) from $t=0$ to $t=5\\text{ s}$. Find when it stops instantaneously, its acceleration, and its net displacement vs. total distance.',
        solutionSteps: [
          'Set $v=0$: $6 - 2t = 0 \\implies t = 3.0\\text{ s}$ (direction reversal!).',
          'Acceleration is slope: $a = -2.0\\text{ m/s}^2$.',
          'Positive triangle ($0\\to 3\\text{ s}$): $A_+ = \\frac{1}{2}(3)(6) = +9\\text{ m}$. At $t=5\\text{ s}$, $v(5) = -4\\text{ m/s}$.',
          'Negative triangle ($3\\to 5\\text{ s}$): $A_- = \\frac{1}{2}(2)(-4) = -4\\text{ m}$. Net displacement $= 9 - 4 = +5\\text{ m}$; distance $= 9 + 4 = 13\\text{ m}$.',
        ],
        finalAnswer: 'Stops at $3.0\\text{ s}$, $a = -2.0\\text{ m/s}^2$, $\\Delta x = +5\\text{ m}$, distance $= 13\\text{ m}$',
      },
    ],
    commonMistakes: [
      'Reading the value on the vertical axis instead of calculating slope when asked for velocity on an $x$-$t$ graph or acceleration on a $v$-$t$ graph.',
      'Forgetting that $v$-$t$ area below the horizontal axis subtracts from displacement while adding to total distance.',
    ],
  },
  '1.7': {
    competencyCode: 'STEM_GP12KIN-Ib-16',
    learningCompetency:
      'Solve for unknown quantities in equations involving one-dimensional uniformly accelerated motion, including free fall ($g = 9.8\\text{ m/s}^2$).',
    detailedTerms: [
      {
        term: 'Uniformly Accelerated Motion (UAM)',
        symbol: '$a = \\text{const}$',
        unit: '$\\text{m/s}^2$',
        formulaLink: '$v_f = v_i + at,\\; \\Delta x = v_i t + \\frac{1}{2}at^2$',
        definition:
          'Motion in which velocity changes by equal increments in equal time intervals so instantaneous acceleration equals average acceleration.',
      },
      {
        term: 'Time-Independent Kinematic Equation',
        symbol: '$v_f^2$',
        unit: '$\\text{m}^2/\\text{s}^2$',
        formulaLink: '$v_f^2 = v_i^2 + 2a\\Delta x$',
        definition:
          'Relates initial speed, final speed, acceleration, and displacement directly without requiring time $t$.',
      },
      {
        term: 'Free Fall Acceleration',
        symbol: '$g$',
        unit: '$9.8\\text{ m/s}^2$',
        formulaLink: '$a_y = -g = -9.8\\text{ m/s}^2$ (upward $+y$)',
        definition:
          'Downward acceleration of any object moving solely under Earth’s gravity near the surface when air resistance is negligible.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Vertically Tossed Ball & Peak Symmetry',
        difficulty: 'Standard',
        problem:
          'A ball is thrown straight upward with $v_{iy} = +19.6\\text{ m/s}$ from rooftop height $y = 0$. Find the time to reach peak height and the maximum height reached ($g = 9.8\\text{ m/s}^2$).',
        solutionSteps: [
          'At the peak, $v_{fy} = 0$. Use $v_{fy} = v_{iy} - gt_{\\text{peak}}$: $0 = 19.6 - 9.8 t_{\\text{peak}} \\implies t_{\\text{peak}} = 2.0\\text{ s}$.',
          'Use $v_{fy}^2 = v_{iy}^2 - 2g\\Delta y$: $0 = (19.6)^2 - 2(9.8)H_{\\max} \\implies H_{\\max} = \\frac{384.16}{19.6} = 19.6\\text{ m}$.',
        ],
        finalAnswer: '$t_{\\text{peak}} = 2.0\\text{ s}$, $H_{\\max} = 19.6\\text{ m}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Emergency Braking Distance',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A bus moving at $72\\text{ km/h}$ spots debris $45\\text{ m}$ ahead. The driver has a reaction time of $0.50\\text{ s}$ before applying brakes that decelerate the bus at $-5.0\\text{ m/s}^2$. Does the bus stop in time?',
        solutionSteps: [
          'Convert initial speed: $v_i = 72 / 3.6 = 20.0\\text{ m/s}$.',
          'Reaction distance (constant speed): $d_{\\text{react}} = (20.0)(0.50) = 10.0\\text{ m}$.',
          'Braking distance ($v_f = 0$): $0 = 20^2 + 2(-5.0)d_{\\text{brake}} \\implies d_{\\text{brake}} = \\frac{400}{10} = 40.0\\text{ m}$.',
          'Total stopping distance: $10.0 + 40.0 = 50.0\\text{ m} > 45\\text{ m}$, so it hits the debris by $5.0\\text{ m}$ unless it slows earlier.',
        ],
        finalAnswer: 'No; total stopping distance is $50.0\\text{ m}$ ($5.0\\text{ m}$ past the obstacle)',
      },
    ],
    commonMistakes: [
      'Assuming acceleration $a_y = 0$ at the top of a free-fall arc—velocity $v_y = 0$ momentarily, but $a_y = -9.8\\text{ m/s}^2$ continuously.',
      'Using inconsistent signs for upward velocity ($+$) and downward gravity ($-g$).',
    ],
  },
  '1.8': {
    competencyCode: 'STEM_GP12KIN-Ic-22',
    learningCompetency:
      'Deduce the consequences of the independence of vertical and horizontal components of projectile motion and calculate range, peak height, and time of flight.',
    detailedTerms: [
      {
        term: 'Horizontal Velocity Component',
        symbol: '$v_x$',
        unit: '$\\text{m/s}$',
        formulaLink: '$v_x = v_0\\cos\\theta = \\text{constant}$',
        definition:
          'Horizontal speed remains constant throughout ideal projectile flight because horizontal acceleration $a_x = 0$.',
      },
      {
        term: 'Vertical Velocity Component',
        symbol: '$v_y$',
        unit: '$\\text{m/s}$',
        formulaLink: '$v_{iy} = v_0\\sin\\theta,\\; v_y(t) = v_{iy} - gt$',
        definition:
          'Vertical velocity undergoes constant downward gravitational acceleration $-g$, shrinking to zero only at maximum height.',
      },
      {
        term: 'Horizontal Range',
        symbol: '$R$',
        unit: '$\\text{m}$',
        formulaLink: '$R = \\frac{v_0^2\\sin(2\\theta)}{g}$ (level ground)',
        definition:
          'Horizontal distance covered before returning to launch height; maximized at $\\theta = 45^\\circ$ and equal for complementary angles ($\\theta$ and $90^\\circ - \\theta$).',
      },
      {
        term: 'Maximum Projectile Height',
        symbol: '$H_{\\max}$',
        unit: '$\\text{m}$',
        formulaLink: '$H_{\\max} = \\frac{(v_0\\sin\\theta)^2}{2g}$',
        definition:
          'Highest vertical altitude reached when $v_y = 0$, determined exclusively by vertical launch speed.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Horizontal Cliff Launch',
        difficulty: 'Standard',
        problem:
          'A relief parcel is rolled horizontally off a $44.1\\text{ m}$ bridge deck at $v_{0x} = 15.0\\text{ m/s}$. Find time of flight and horizontal landing distance from the base ($g = 9.8\\text{ m/s}^2$).',
        solutionSteps: [
          'For horizontal launch, $v_{iy} = 0$. Use $-44.1 = 0 - \\frac{1}{2}(9.8)t^2 \\implies t^2 = \\frac{88.2}{9.8} = 9.0 \\implies t = 3.0\\text{ s}$.',
          'Compute horizontal distance: $\\Delta x = v_{0x}\\,t = (15.0\\text{ m/s})(3.0\\text{ s}) = 45.0\\text{ m}$.',
        ],
        finalAnswer: '$t = 3.0\\text{ s}$, $\\Delta x = 45.0\\text{ m}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Elevated Launch Landing Velocity',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A sepak takraw ball is kicked from ground level at $v_0 = 20.0\\text{ m/s}$ and $\\theta = 37^\\circ$ ($\\cos 37^\\circ \\approx 0.80$, $\\sin 37^\\circ \\approx 0.60$). Find time of flight, horizontal range, and speed at the highest point.',
        solutionSteps: [
          'Resolve components: $v_{ix} = 20.0(0.80) = 16.0\\text{ m/s}$, $v_{iy} = 20.0(0.60) = 12.0\\text{ m/s}$.',
          'Total flight time on level court: $T = \\frac{2 v_{iy}}{g} = \\frac{2(12.0)}{9.8} \\approx 2.45\\text{ s}$.',
          'Range: $R = v_{ix} T = 16.0 \\times 2.45 \\approx 39.2\\text{ m}$.',
          'At highest point $v_y = 0$, so total speed equals $v_x = 16.0\\text{ m/s}$ (NOT zero!).',
        ],
        finalAnswer: '$T \\approx 2.45\\text{ s}$, $R \\approx 39.2\\text{ m}$, $v_{\\text{peak}} = 16.0\\text{ m/s}$',
      },
    ],
    commonMistakes: [
      'Saying velocity at the top of a projectile arc is zero—only $v_y = 0$; horizontal speed $v_x = v_0\\cos\\theta$ keeps the projectile moving.',
      'Applying $R = v_0^2\\sin(2\\theta)/g$ when landing height differs from launch height (use $y(t)$ quadratic for cliff launches).',
    ],
  },
  '1.9': {
    competencyCode: 'STEM_GP12KIN-Ic-24',
    learningCompetency:
      'Infer quantities associated with circular motion such as tangential velocity, centripetal acceleration, tangential acceleration, and radius of curvature.',
    detailedTerms: [
      {
        term: 'Tangential Speed',
        symbol: '$v$',
        unit: '$\\text{m/s}$',
        formulaLink: '$v = \\frac{2\\pi r}{T} = \\omega r$',
        definition:
          'Linear speed tangent to the circular path; direction turns continuously even when magnitude is constant.',
      },
      {
        term: 'Centripetal Acceleration',
        symbol: '$a_c$',
        unit: '$\\text{m/s}^2$',
        formulaLink: '$a_c = \\frac{v^2}{r} = \\frac{4\\pi^2 r}{T^2}$',
        definition:
          'Center-seeking radial acceleration caused by continuous directional change of the velocity vector.',
      },
      {
        term: 'Centripetal Net Force',
        symbol: '$F_c$',
        unit: '$\\text{N}$',
        formulaLink: '$F_c = \\frac{mv^2}{r}$',
        definition:
          'Resultant inward radial force (tension, friction, normal, or gravity) required to bend an object’s path into a circle of radius $r$.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Unbanked Highway Curve & Friction Limit',
        difficulty: 'Standard',
        problem:
          'A $1,200\\text{ kg}$ car rounds a flat curve of radius $r = 50\\text{ m}$ at $v = 15\\text{ m/s}$. Find the centripetal acceleration and minimum static friction force needed to prevent skidding.',
        solutionSteps: [
          'Centripetal acceleration: $a_c = \\frac{v^2}{r} = \\frac{15^2}{50} = \\frac{225}{50} = 4.5\\text{ m/s}^2$.',
          'Required inward friction force: $F_c = m a_c = 1200 \\times 4.5 = 5,400\\text{ N}$.',
        ],
        finalAnswer: '$a_c = 4.5\\text{ m/s}^2$, $F_c = 5,400\\text{ N}$ inward',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Minimum Speed at Top of Vertical Loop',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A bucket of water is swung in a vertical circle of radius $r = 0.90\\text{ m}$. Find the minimum speed at the very top so the water does not spill ($g = 9.8\\text{ m/s}^2$).',
        solutionSteps: [
          'At the critical minimum speed, normal force from the bucket bottom drops to $N = 0$, leaving only gravity $mg = \\frac{m v_{\\min}^2}{r}$.',
          'Mass cancels: $v_{\\min} = \\sqrt{g r} = \\sqrt{9.8 \\times 0.90} = \\sqrt{8.82} \\approx 2.97\\text{ m/s}$.',
        ],
        finalAnswer: '$v_{\\min} \\approx 2.97\\text{ m/s}$',
      },
    ],
    commonMistakes: [
      'Drawing a "centrifugal force" outward on a free-body diagram—real forces push or pull inward toward the circle center.',
      'Forgetting to square velocity in $a_c = v^2 / r$ when speed doubles (acceleration quadruples!).',
    ],
  },
  '1.10': {
    competencyCode: 'STEM_GP12KIN-Ic-23',
    learningCompetency:
      'Solve problems involving relative velocities in one and two dimensions using vector addition.',
    detailedTerms: [
      {
        term: 'Reference Frame',
        symbol: '$S, S\'$',
        unit: 'Coordinate system',
        formulaLink: 'Observer + clock fixed to a body',
        definition:
          'Coordinate perspective from which an observer measures positions and velocities (e.g., riverbank vs. moving boat).',
      },
      {
        term: 'Galilean Relative Velocity Law',
        symbol: '$\\vec{v}_{A/C}$',
        unit: '$\\text{m/s}$',
        formulaLink: '$\\vec{v}_{A/C} = \\vec{v}_{A/B} + \\vec{v}_{B/C}$',
        definition:
          'Links velocity of object A relative to frame C by linking subscripts: outer subscripts match ($A$ first, $C$ last) and inner subscript $B$ cancels.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Boat Aimed Straight Across a Flowing River',
        difficulty: 'Standard',
        problem:
          'A bangka crosses a $120\\text{ m}$-wide river aimed straight north at $4.0\\text{ m/s}$ relative to water, while the river flows east at $3.0\\text{ m/s}$. Find crossing time, resultant ground speed, and downstream drift.',
        solutionSteps: [
          'Crossing time depends only on the northward component: $t = \\frac{120\\text{ m}}{4.0\\text{ m/s}} = 30.0\\text{ s}$.',
          'Ground speed: $v_{\\text{ground}} = \\sqrt{4.0^2 + 3.0^2} = 5.0\\text{ m/s}$.',
          'Downstream drift: $d_{\\text{east}} = (3.0\\text{ m/s})(30.0\\text{ s}) = 90.0\\text{ m}$.',
        ],
        finalAnswer: '$t = 30.0\\text{ s}$, $v = 5.0\\text{ m/s}$, drift $= 90.0\\text{ m}$ east',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Head-On Closing Speed',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'Bus A travels north along EDSA at $+20\\text{ m/s}$ while Bus B approaches south at $-15\\text{ m/s}$ relative to the road. Find the velocity of Bus A relative to Bus B.',
        solutionSteps: [
          'Use $\\vec{v}_{A/B} = \\vec{v}_{A/G} - \\vec{v}_{B/G}$.',
          'Substitute signed velocities: $v_{A/B} = (+20) - (-15) = +35\\text{ m/s}$ northward.',
        ],
        finalAnswer: '$\\vec{v}_{A/B} = 35\\text{ m/s}$ north',
      },
    ],
    commonMistakes: [
      'Reversing subscript order: remember $\\vec{v}_{A/B} = -\\vec{v}_{B/A}$.',
      'Using ground speed instead of perpendicular river-crossing speed to compute crossing time.',
    ],
  },
  '1.11': {
    competencyCode: 'STEM_GP12KIN-Ic-26',
    learningCompetency:
      'Integrate uniformly accelerated motion, projectile motion, circular motion, and relative motion equations to solve multi-concept DepEd performance tasks.',
    detailedTerms: [
      {
        term: 'Motion Model Selection',
        symbol: 'UAM / Projectile / UCM / Rel',
        unit: 'Problem strategy',
        formulaLink: 'Check $a_x, a_y, a_c$ before choosing formula',
        definition:
          'Identifying whether acceleration is constant linear ($a$), gravitational ($a_y=-g, a_x=0$), centripetal ($v^2/r$), or frame-dependent before substituting values.',
      },
      {
        term: 'Vector Orthogonal Decomposition',
        symbol: '$A_x, A_y$',
        unit: 'Matched to $\\vec{A}$',
        formulaLink: '$A_x = A\\cos\\theta,\\; A_y = A\\sin\\theta$',
        definition:
          'Splitting tilted velocities or displacements into independent perpendicular axes so scalar 1D kinematics holds along each axis.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Rescue Helicopter Wind + Vertical Drop',
        difficulty: 'Standard',
        problem:
          'A helicopter hovers at $78.4\\text{ m}$ altitude above floodwaters and drops a life buoy into a river flowing steadily downstream at $2.5\\text{ m/s}$. How far downstream of the impact point should the buoy land relative to a fixed bridge? ($g = 9.8\\text{ m/s}^2$, helicopter stationary over ground)',
        solutionSteps: [
          'Drop time: $78.4 = \\frac{1}{2}(9.8)t^2 \\implies t^2 = 16 \\implies t = 4.0\\text{ s}$.',
          'Because the buoy is dropped with zero horizontal velocity relative to Earth, it lands directly below the helicopter, while the river water moves $2.5 \\times 4.0 = 10.0\\text{ m}$ past it during the fall!',
        ],
        finalAnswer: '$t = 4.0\\text{ s}$; water moves $10.0\\text{ m}$ during fall',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Chasing Car Catch-Up',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A speeding car passes a checkpoint at constant $25\\text{ m/s}$. At that exact instant ($t = 0$), a patrol motorcycle starts from rest at the checkpoint with constant acceleration $a = 5.0\\text{ m/s}^2$. When and where does the patrol catch the car?',
        solutionSteps: [
          'Write position equations: $x_{\\text{car}}(t) = 25t$ and $x_{\\text{moto}}(t) = \\frac{1}{2}(5.0)t^2 = 2.5t^2$.',
          'Set positions equal: $2.5t^2 = 25t \\implies 2.5t(t - 10) = 0$.',
          'Non-zero catch-up time: $t = 10.0\\text{ s}$. Position: $x = 25(10.0) = 250\\text{ m}$.',
        ],
        finalAnswer: '$t = 10.0\\text{ s}$ at $x = 250\\text{ m}$',
      },
    ],
    commonMistakes: [
      'Equating velocities instead of positions when solving two-vehicle catch-up problems (equal velocities only mark maximum separation!).',
      'Plugging degree values into a radian-mode calculator without checking mode.',
    ],
  },
  '2.1': {
    competencyCode: 'STEM_GP12N-Id-28',
    learningCompetency:
      'Design classroom force experiments using spring scales and incline setups and resolve net force in equilibrium and accelerated cases.',
    detailedTerms: [
      {
        term: 'Net Force',
        symbol: '$\\vec{F}_{\\text{net}}$',
        unit: '$\\text{N}$ ($\\text{kg}\\cdot\\text{m/s}^2$)',
        formulaLink: '$\\vec{F}_{\\text{net}} = \\sum \\vec{F}_i$',
        definition:
          'Vector sum of every external push or pull acting directly on the chosen system.',
      },
      {
        term: 'Free-Body Diagram (FBD)',
        symbol: 'FBD',
        unit: 'Vector diagram',
        formulaLink: 'Isolates one body + all external forces',
        definition:
          'Standardized DepEd sketch representing the object as a dot/box with arrows drawn exclusively for forces exerted ON that object by its environment.',
      },
      {
        term: 'Spring Balance (Dynamometer)',
        symbol: '$F_s$',
        unit: '$\\text{N}$',
        formulaLink: '$F_s = k\\,\\Delta x$',
        definition:
          'Calibrated Hookean instrument measuring pulling tension or weight in newtons via elastic spring extension.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Two Opposite Pulls on a Lab Cart',
        difficulty: 'Standard',
        problem:
          'Two spring scales pull a $2.0\\text{ kg}$ lab cart along a frictionless track: Scale A pulls right with $14.0\\text{ N}$ while Scale B pulls left with $6.0\\text{ N}$. Find the net force and resulting acceleration.',
        solutionSteps: [
          'Assign right as $+$: $F_{\\text{net}} = +14.0\\text{ N} - 6.0\\text{ N} = +8.0\\text{ N}$.',
          'Apply $a = F_{\\text{net}}/m = 8.0 / 2.0 = +4.0\\text{ m/s}^2$ to the right.',
        ],
        finalAnswer: '$F_{\\text{net}} = +8.0\\text{ N}$ right, $a = +4.0\\text{ m/s}^2$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Zero-Error Calibration & Equilibrium Check',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A spring scale has a zero-reading of $+0.4\\text{ N}$ when unloaded. When holding a hanging block motionless, it reads $10.2\\text{ N}$. Find the true weight and mass of the block ($g = 9.8\\text{ m/s}^2$).',
        solutionSteps: [
          'Subtract zero-error offset: $W_{\\text{true}} = 10.2\\text{ N} - 0.4\\text{ N} = 9.8\\text{ N}$.',
          'Calculate mass from weight: $m = \\frac{W}{g} = \\frac{9.8\\text{ N}}{9.8\\text{ m/s}^2} = 1.00\\text{ kg}$.',
        ],
        finalAnswer: '$W = 9.8\\text{ N}$, $m = 1.00\\text{ kg}$',
      },
    ],
    commonMistakes: [
      'Including $m\\vec{a}$ as an extra force arrow inside a Free-Body Diagram ($m\\vec{a}$ is the result of forces, not a force itself).',
      'Ignoring spring scale zero-offset before recording classroom force measurements.',
    ],
  },
  '2.2': {
    competencyCode: 'STEM_GP12N-Ie-34',
    learningCompetency:
      'Differentiate contact and non-contact forces—weight, normal force, tension, static/kinetic friction, and spring force—and compute their magnitudes.',
    detailedTerms: [
      {
        term: 'Weight',
        symbol: '$W$',
        unit: '$\\text{N}$',
        formulaLink: '$W = m\\,g$',
        definition:
          'Downward gravitational force Earth exerts on a mass; varies with local $g$, unlike intrinsic mass $m$.',
      },
      {
        term: 'Normal Force',
        symbol: '$N$ or $F_N$',
        unit: '$\\text{N}$',
        formulaLink: 'Perpendicular to contact surface ($N \\ne mg$ on slopes)',
        definition:
          'Contact support force exerted perpendicularly outward by a surface to prevent penetration.',
      },
      {
        term: 'Static Friction',
        symbol: '$f_s$',
        unit: '$\\text{N}$',
        formulaLink: '$0 \\le f_s \\le f_{s,\\max} = \\mu_s N$',
        definition:
          'Self-adjusting resistive force preventing relative sliding until applied parallel force exceeds $\\mu_s N$.',
      },
      {
        term: 'Kinetic Friction',
        symbol: '$f_k$',
        unit: '$\\text{N}$',
        formulaLink: '$f_k = \\mu_k N$',
        definition:
          'Roughly constant friction opposing active sliding between two surfaces, typically smaller than peak static friction ($\\mu_k < \\mu_s$).',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Normal Force Under a Vertical Push',
        difficulty: 'Standard',
        problem:
          'A $10\\text{ kg}$ box rests on a flat concrete floor while a student presses downward on its top with $30\\text{ N}$. Find the normal force $N$ exerted by the floor ($g = 9.8\\text{ m/s}^2$).',
        solutionSteps: [
          'Compute weight: $W = mg = 10 \\times 9.8 = 98\\text{ N}$ downward.',
          'Vertical equilibrium ($\\sum F_y = 0$): $N - W - 30 = 0 \\implies N = 98 + 30 = 128\\text{ N}$.',
        ],
        finalAnswer: '$N = 128\\text{ N}$ upward',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Breakaway vs. Sliding Friction',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A $20\\text{ kg}$ wooden crate sits on a level warehouse floor with $\\mu_s = 0.45$ and $\\mu_k = 0.30$. Find (a) the minimum horizontal push to start sliding, and (b) its acceleration once pushed steadily at $100\\text{ N}$ ($g = 9.8\\text{ m/s}^2$).',
        solutionSteps: [
          'Normal force: $N = mg = 20 \\times 9.8 = 196\\text{ N}$.',
          '(a) Breakaway threshold: $f_{s,\\max} = 0.45 \\times 196 = 88.2\\text{ N}$.',
          '(b) Once moving, kinetic friction acts: $f_k = 0.30 \\times 196 = 58.8\\text{ N}$.',
          'Acceleration: $a = \\frac{100 - 58.8}{20} = \\frac{41.2}{20} = 2.06\\text{ m/s}^2$.',
        ],
        finalAnswer: '(a) $88.2\\text{ N}$; (b) $2.06\\text{ m/s}^2$',
      },
    ],
    commonMistakes: [
      'Always writing $N = mg$ even when an applied force has a vertical component or the surface is tilted at angle $\\theta$ ($N = mg\\cos\\theta$).',
      'Using $\\mu_s$ when an object is already sliding—switch immediately to $\\mu_k$.',
    ],
  },
  '2.3': {
    competencyCode: 'STEM_GP12V-Ia-8',
    learningCompetency:
      'Perform addition of 1D and 2D vectors using the component method and determine resultant magnitude and direction.',
    detailedTerms: [
      {
        term: 'Vector Component',
        symbol: '$A_x, A_y$',
        unit: 'Same as vector',
        formulaLink: '$A_x = A\\cos\\theta,\\; A_y = A\\sin\\theta$ (standard angle from $+x$)',
        definition:
          'Signed scalar projections of a 2D vector along perpendicular $x$ and $y$ coordinate axes.',
      },
      {
        term: 'Resultant Vector',
        symbol: '$\\vec{R}$',
        unit: 'Matched unit',
        formulaLink: '$R = \\sqrt{R_x^2 + R_y^2},\\; \\theta = \\tan^{-1}(R_y/R_x)$',
        definition:
          'Single net vector produced by adding two or more vectors tail-to-tip or summing their orthogonal components.',
      },
      {
        term: 'Quadrant Angle Correction',
        symbol: '$\\theta_{\\text{std}}$',
        unit: 'Degrees ($^\\circ$)',
        formulaLink: 'Add $180^\\circ$ whenever $R_x < 0$',
        definition:
          'Adjusting calculator $\\tan^{-1}(R_y/R_x)$ based on the signs of $(R_x, R_y)$ so direction matches the true physical quadrant.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Two Force Ropes on a Bollard',
        difficulty: 'Standard',
        problem:
          'Rope 1 pulls a dock cleat with $50\\text{ N}$ due east ($0^\\circ$) and Rope 2 pulls with $40\\text{ N}$ at $60^\\circ$ north of east. Find the resultant force magnitude.',
        solutionSteps: [
          'Resolve Rope 1: $F_{1x} = 50\\text{ N},\\, F_{1y} = 0$.',
          'Resolve Rope 2: $F_{2x} = 40\\cos 60^\\circ = 20\\text{ N},\\, F_{2y} = 40\\sin 60^\\circ = 34.64\\text{ N}$.',
          'Sum components: $R_x = 70\\text{ N},\\, R_y = 34.64\\text{ N}$.',
          'Magnitude: $R = \\sqrt{70^2 + 34.64^2} = \\sqrt{4900 + 1200} = 78.1\\text{ N}$.',
        ],
        finalAnswer: '$R \\approx 78.1\\text{ N}$ at $26.3^\\circ$ north of east',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Third Quadrant Resultant',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'Add $\\vec{A} = 10\\text{ m}$ at $150^\\circ$ and $\\vec{B} = 12\\text{ m}$ at $240^\\circ$ (angles measured CCW from $+x$). Find $R_x, R_y, R,$ and exact standard angle.',
        solutionSteps: [
          '$A_x = 10\\cos 150^\\circ = -8.66\\text{ m},\\; A_y = 10\\sin 150^\\circ = +5.00\\text{ m}$.',
          '$B_x = 12\\cos 240^\\circ = -6.00\\text{ m},\\; B_y = 12\\sin 240^\\circ = -10.39\\text{ m}$.',
          '$R_x = -14.66\\text{ m},\\; R_y = -5.39\\text{ m}$ (both negative $\\implies$ Quadrant III!).',
          '$R = \\sqrt{(-14.66)^2 + (-5.39)^2} \\approx 15.6\\text{ m}$; $\\theta = \\tan^{-1}(-5.39/-14.66) + 180^\\circ = 20.2^\\circ + 180^\\circ = 200.2^\\circ$.',
        ],
        finalAnswer: '$R = 15.6\\text{ m}$ at $\\theta = 200.2^\\circ$',
      },
    ],
    commonMistakes: [
      'Accepting a raw calculator $\\tan^{-1}$ angle in Quadrant I when both $R_x$ and $R_y$ are negative (Quadrant III).',
      'Adding vector magnitudes arithmetically ($10 + 12 = 22$) without resolving components first.',
    ],
  },
  '2.4': {
    competencyCode: 'STEM_GP12N-Id-29',
    learningCompetency:
      'Apply Newton’s first, second, and third laws of motion to inertial frames, tensioned systems, and inclined planes.',
    detailedTerms: [
      {
        term: 'Newton’s First Law (Inertia)',
        symbol: '$\\sum\\vec{F} = 0$',
        unit: '$\\text{N}$',
        formulaLink: '$\\sum\\vec{F} = 0 \\iff \\vec{v} = \\text{constant}$',
        definition:
          'An object remains at rest or moves at constant velocity in an inertial frame unless acted upon by a non-zero net external force.',
      },
      {
        term: 'Newton’s Second Law',
        symbol: '$\\sum\\vec{F} = m\\vec{a}$',
        unit: '$\\text{N} = \\text{kg}\\cdot\\text{m/s}^2$',
        formulaLink: '$\\sum F_x = ma_x,\\; \\sum F_y = ma_y$',
        definition:
          'Acceleration is directly proportional to net external force and inversely proportional to mass, pointing along the net force.',
      },
      {
        term: 'Newton’s Third Law (Action-Reaction)',
        symbol: '$\\vec{F}_{AB} = -\\vec{F}_{BA}$',
        unit: '$\\text{N}$',
        formulaLink: 'Equal magnitude, opposite direction, DIFFERENT bodies',
        definition:
          'Whenever body A pushes or pulls body B, body B simultaneously exerts an equal-and-opposite force on body A—action-reaction pairs never cancel because they act on different objects.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Frictionless Inclined Plane ($30^\\circ$)',
        difficulty: 'Standard',
        problem:
          'A $5.0\\text{ kg}$ crate slides down a frictionless $30^\\circ$ loading ramp. Find the normal force $N$ and down-ramp acceleration $a$ ($g = 9.8\\text{ m/s}^2$).',
        solutionSteps: [
          'Perpendicular to ramp: $N = mg\\cos 30^\\circ = 5.0(9.8)(0.866) = 42.4\\text{ N}$.',
          'Parallel to ramp: $mg\\sin 30^\\circ = ma \\implies a = g\\sin 30^\\circ = 9.8(0.50) = 4.9\\text{ m/s}^2$.',
        ],
        finalAnswer: '$N = 42.4\\text{ N}$, $a = 4.9\\text{ m/s}^2$ down-ramp',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Coupled Atwood Machine',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'Two blocks, $m_1 = 3.0\\text{ kg}$ and $m_2 = 5.0\\text{ kg}$, hang over a light frictionless pulley. Find the acceleration $a$ of the system and rope tension $T$ ($g = 9.8\\text{ m/s}^2$).',
        solutionSteps: [
          'Whole-system acceleration: $a = \\frac{(m_2 - m_1)g}{m_1 + m_2} = \\frac{(5.0 - 3.0)(9.8)}{3.0 + 5.0} = \\frac{19.6}{8.0} = 2.45\\text{ m/s}^2$.',
          'Apply $\\sum F = ma$ to rising $m_1$: $T - m_1 g = m_1 a \\implies T = 3.0(9.8 + 2.45) = 36.8\\text{ N}$.',
        ],
        finalAnswer: '$a = 2.45\\text{ m/s}^2$, $T = 36.8\\text{ N}$',
      },
    ],
    commonMistakes: [
      'Assuming weight $mg$ and normal force $N$ form a Newton’s 3rd Law pair—they act on the SAME block, whereas the 3rd Law reaction to $N$ pushes downward on the floor!',
      'Using $T = m_2 g$ in a moving Atwood machine instead of solving $m_2 g - T = m_2 a$.',
    ],
  },
  '2.5': {
    competencyCode: 'STEM_GP12WE-Ig-41',
    learningCompetency:
      'Calculate work done by constant or variable forces and determine mechanical power in horizontal, inclined, and lifting tasks.',
    detailedTerms: [
      {
        term: 'Mechanical Work',
        symbol: '$W$',
        unit: '$\\text{J}$ ($\\text{N}\\cdot\\text{m}$)',
        formulaLink: '$W = F\\,d\\cos\\theta$',
        definition:
          'Energy transferred to or from an object via a force acting through a displacement; zero when force is perpendicular ($\\theta = 90^\\circ$) or displacement is zero.',
      },
      {
        term: 'Mechanical Power',
        symbol: '$P$',
        unit: '$\\text{W}$ ($\\text{J/s}$)',
        formulaLink: '$P = \\frac{W}{t} = F\\,v\\cos\\theta$',
        definition:
          'Rate of doing mechanical work; $1\\text{ horsepower (hp)} \\approx 746\\text{ W}$.',
      },
      {
        term: 'Spring Work',
        symbol: '$W_s$',
        unit: '$\\text{J}$',
        formulaLink: '$W_{\\text{applied}} = \\frac{1}{2}kx^2$',
        definition:
          'Area under the linear Hooke’s law force-vs-displacement triangle, quadratic in stretch $x$.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Zero Work vs. Negative Friction Work',
        difficulty: 'Standard',
        problem:
          'A student carries a $15\\text{ N}$ stack of Physics books horizontally $20\\text{ m}$ at constant speed, while floor friction on a pushed box does $-120\\text{ J}$ of work over $6.0\\text{ m}$. Find the work done by the student’s upward hand force and the friction magnitude.',
        solutionSteps: [
          'Upward hand force is at $\\theta = 90^\\circ$ to horizontal motion: $W_{\\text{hand}} = (15)(20)\\cos 90^\\circ = 0\\text{ J}$.',
          'For friction ($\\theta = 180^\\circ$): $-120 = f_k (6.0)(-1) \\implies f_k = 20.0\\text{ N}$.',
        ],
        finalAnswer: '$W_{\\text{hand}} = 0\\text{ J}$, $f_k = 20.0\\text{ N}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Water Pump Lift Power',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'An agricultural water pump lifts $300\\text{ kg}$ of irrigation water vertically by $12.0\\text{ m}$ every minute. Compute the minimum useful power in watts and horsepower ($g = 9.8\\text{ m/s}^2$, $1\\text{ hp} = 746\\text{ W}$).',
        solutionSteps: [
          'Work per minute: $W = mgh = (300)(9.8)(12.0) = 35,280\\text{ J}$.',
          'Power: $P = \\frac{35,280\\text{ J}}{60\\text{ s}} = 588\\text{ W}$.',
          'Convert to horsepower: $588 / 746 \\approx 0.788\\text{ hp}$.',
        ],
        finalAnswer: '$P = 588\\text{ W}$ ($0.79\\text{ hp}$)',
      },
    ],
    commonMistakes: [
      'Using $\\theta$ relative to the vertical instead of the angle between force $\\vec{F}$ and displacement $\\vec{d}$.',
      'Saying "I held this heavy bag still for 5 minutes so I did lots of physics work"—if $\\Delta x = 0$, mechanical work is $0\\text{ J}$.',
    ],
  },
  '2.6': {
    competencyCode: 'STEM_GP12WE-Ih-55',
    learningCompetency:
      'Solve problems involving kinetic energy, gravitational/elastic potential energy, and the law of conservation of mechanical energy with non-conservative forces.',
    detailedTerms: [
      {
        term: 'Kinetic Energy',
        symbol: '$K$',
        unit: '$\\text{J}$',
        formulaLink: '$K = \\frac{1}{2}mv^2$',
        definition:
          'Scalar translational energy of motion; depends on the square of speed ($2\\times$ speed gives $4\\times$ kinetic energy).',
      },
      {
        term: 'Gravitational Potential Energy',
        symbol: '$U_g$',
        unit: '$\\text{J}$',
        formulaLink: '$U_g = mgh$',
        definition:
          'Stored energy of position within Earth’s near-surface uniform gravitational field relative to a chosen zero reference height.',
      },
      {
        term: 'Elastic Potential Energy',
        symbol: '$U_s$',
        unit: '$\\text{J}$',
        formulaLink: '$U_s = \\frac{1}{2}kx^2$',
        definition:
          'Mechanical energy stored reversibly in a compressed or stretched elastic spring of stiffness $k$.',
      },
      {
        term: 'Work-Energy Balance with Friction',
        symbol: '$W_{\\text{nc}}$',
        unit: '$\\text{J}$',
        formulaLink: '$K_i + U_i + W_{\\text{nc}} = K_f + U_f$',
        definition:
          'General mechanical energy balance accounting for thermal losses from non-conservative friction ($W_{\\text{nc}} = -f_k d$).',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Spring Launcher to Vertical Height',
        difficulty: 'Standard',
        problem:
          'A $0.20\\text{ kg}$ dart compresses a vertical spring ($k = 400\\text{ N/m}$) by $x = 0.10\\text{ m}$ and launches straight up. Ignoring drag, find the maximum height $h$ gained ($g = 9.8\\text{ m/s}^2$).',
        solutionSteps: [
          'Initial elastic PE converts completely to gravitational PE at peak: $\\frac{1}{2}kx^2 = mgh$.',
          'Left side: $0.5(400)(0.10)^2 = 2.00\\text{ J}$.',
          'Solve for $h$: $h = \\frac{2.00}{(0.20)(9.8)} \\approx 1.02\\text{ m}$.',
        ],
        finalAnswer: '$h \\approx 1.02\\text{ m}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Roller Coaster With Friction Loss',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A $2.0\\text{ kg}$ block slides from rest down a $5.0\\text{ m}$-high ramp and reaches the bottom at $8.0\\text{ m/s}$. How much mechanical energy was converted into thermal energy by friction ($g = 9.8\\text{ m/s}^2$)?',
        solutionSteps: [
          'Initial mechanical energy: $E_i = mgh = (2.0)(9.8)(5.0) = 98.0\\text{ J}$.',
          'Final kinetic energy: $E_f = \\frac{1}{2}(2.0)(8.0)^2 = 64.0\\text{ J}$.',
          'Energy lost to heat: $|W_f| = E_i - E_f = 98.0 - 64.0 = 34.0\\text{ J}$ ($W_{\\text{nc}} = -34.0\\text{ J}$).',
        ],
        finalAnswer: '$34.0\\text{ J}$ dissipated as heat ($W_{\\text{nc}} = -34.0\\text{ J}$)',
      },
    ],
    commonMistakes: [
      'Forgetting to square speed in $\\frac{1}{2}mv^2$ or adding $W_{\\text{nc}}$ with a $+$ sign when friction drains energy.',
      'Assuming $v_{\\text{bottom}}$ depends on mass on a frictionless ramp—mass cancels cleanly in $\\frac{1}{2}mv^2 = mgh$.',
    ],
  },
  '2.7': {
    competencyCode: 'STEM_GP12MMIC-Ih-63',
    learningCompetency:
      'Relate impulse and momentum, apply conservation of linear momentum to elastic and inelastic collisions, and explain collision safety features.',
    detailedTerms: [
      {
        term: 'Linear Momentum',
        symbol: '$\\vec{p}$',
        unit: '$\\text{kg}\\cdot\\text{m/s}$',
        formulaLink: '$\\vec{p} = m\\vec{v}$',
        definition:
          'Vector product of mass and velocity indicating how difficult it is to stop a moving body.',
      },
      {
        term: 'Impulse',
        symbol: '$\\vec{J}$',
        unit: '$\\text{N}\\cdot\\text{s}$',
        formulaLink: '$\\vec{J} = \\vec{F}_{\\text{avg}}\\Delta t = \\Delta\\vec{p}$',
        definition:
          'Force integrated over contact duration; extending collision time $\\Delta t$ with airbags or crumple zones slashes peak impact force $\\vec{F}_{\\text{avg}}$ for the same $\\Delta\\vec{p}$.',
      },
      {
        term: 'Elastic vs. Inelastic Collision',
        symbol: '$\\sum\\vec{p}_i = \\sum\\vec{p}_f$',
        unit: 'Conserved $\\vec{p}$',
        formulaLink: 'Elastic conserves both $\\vec{p}$ and $K$; perfectly inelastic sticks ($v_{1f}=v_{2f}$)',
        definition:
          'Total momentum is conserved in all isolated collisions, whereas kinetic energy is conserved only in ideal elastic bounces.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Airbag Collision Force Reduction',
        difficulty: 'Standard',
        problem:
          'A $60\\text{ kg}$ crash-test dummy decelerates from $15\\text{ m/s}$ to $0$. Compare the average force when stopped by a rigid dash in $0.020\\text{ s}$ vs. an airbag in $0.20\\text{ s}$.',
        solutionSteps: [
          'Impulse magnitude is identical: $|\\Delta p| = 60 \\times 15 = 900\\text{ N}\\cdot\\text{s}$.',
          'Rigid dash: $F_1 = 900 / 0.020 = 45,000\\text{ N}$.',
          'Airbag ($10\\times$ longer time): $F_2 = 900 / 0.20 = 4,500\\text{ N}$ ($10\\times$ safer!).',
        ],
        finalAnswer: '$45,000\\text{ N}$ (no airbag) vs. $4,500\\text{ N}$ (with airbag)',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Rebounding Ball Impulse',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A $0.40\\text{ kg}$ basketball hits a wall horizontally at $+8.0\\text{ m/s}$ and rebounds straight back at $-6.0\\text{ m/s}$ during $0.050\\text{ s}$ of contact. Find the impulse and average wall force.',
        solutionSteps: [
          'Sign discipline! $p_i = (0.40)(+8.0) = +3.20\\text{ kg}\\cdot\\text{m/s}$; $p_f = (0.40)(-6.0) = -2.40\\text{ kg}\\cdot\\text{m/s}$.',
          'Impulse: $J = p_f - p_i = -2.40 - 3.20 = -5.60\\text{ N}\\cdot\\text{s}$.',
          'Average force: $F_{\\text{avg}} = \\frac{-5.60}{0.050} = -112\\text{ N}$ (away from wall).',
        ],
        finalAnswer: '$J = -5.60\\text{ N}\\cdot\\text{s}$, $F_{\\text{avg}} = -112\\text{ N}$',
      },
    ],
    commonMistakes: [
      'Subtracting speeds ($8 - 6 = 2$) instead of accounting for opposite rebound direction ($-6 - (+8) = -14\\text{ m/s}$)!',
      'Assuming kinetic energy is conserved in a perfectly inelastic (sticking) collision.',
    ],
  },
  '2.8': {
    competencyCode: 'STEM_GP12RED-IIa-1',
    learningCompetency:
      'Apply rotational kinematic equations and connect angular variables ($\\theta, \\omega, \\alpha$) to linear tangential quantities ($s, v, a_t$).',
    detailedTerms: [
      {
        term: 'Angular Displacement',
        symbol: '$\\Delta\\theta$',
        unit: '$\\text{rad}$',
        formulaLink: '$1\\text{ rev} = 2\\pi\\text{ rad},\\; s = r\\theta$',
        definition:
          'Angle swept by a rotating radius vector; radians must be used whenever linking angular motion to arc length $s$ or speed $v$.',
      },
      {
        term: 'Angular Velocity',
        symbol: '$\\omega$',
        unit: '$\\text{rad/s}$',
        formulaLink: '$\\omega = \\frac{\\Delta\\theta}{\\Delta t},\\; v = r\\omega$',
        definition:
          'Rate of rotation; an entire rigid wheel shares one $\\omega$ while rim points farther out move faster linearly.',
      },
      {
        term: 'Angular Acceleration',
        symbol: '$\\alpha$',
        unit: '$\\text{rad/s}^2$',
        formulaLink: '$\\alpha = \\frac{\\Delta\\omega}{\\Delta t},\\; a_t = r\\alpha$',
        definition:
          'Rate of change of angular velocity; drives tangential linear acceleration $a_t$.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Converting RPM to Tangential Fan Tip Speed',
        difficulty: 'Standard',
        problem:
          'An electric fan blade of radius $r = 0.20\\text{ m}$ spins at $900\\text{ rpm}$. Find angular velocity $\\omega$ in $\\text{rad/s}$ and blade-tip linear speed $v$.',
        solutionSteps: [
          'Convert rpm to $\\text{rad/s}$: $\\omega = 900 \\times \\frac{2\\pi}{60} = 30\\pi \\approx 94.2\\text{ rad/s}$.',
          'Tip speed: $v = r\\omega = 0.20 \\times 94.2 \\approx 18.8\\text{ m/s}$.',
        ],
        finalAnswer: '$\\omega \\approx 94.2\\text{ rad/s}$, $v \\approx 18.8\\text{ m/s}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Spin-Up Revolutions',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A potter’s wheel accelerates uniformly from rest at $\\alpha = 2.0\\text{ rad/s}^2$ for $6.0\\text{ s}$. How many full revolutions does it complete?',
        solutionSteps: [
          'Angular displacement: $\\Delta\\theta = \\omega_i t + \\frac{1}{2}\\alpha t^2 = 0 + 0.5(2.0)(6.0)^2 = 36.0\\text{ rad}$.',
          'Convert radians to revolutions: $N = \\frac{36.0}{2\\pi} \\approx 5.73\\text{ revolutions}$.',
        ],
        finalAnswer: '$\\Delta\\theta = 36.0\\text{ rad}$ ($5.73\\text{ rev}$)',
      },
    ],
    commonMistakes: [
      'Plugging revolutions per minute (rpm) or degrees directly into $v = r\\omega$ without converting to $\\text{rad/s}$.',
      'Confusing tangential acceleration $a_t = r\\alpha$ (changes speed) with centripetal acceleration $a_c = r\\omega^2$ (changes direction).',
    ],
  },
  '2.9': {
    competencyCode: 'STEM_GP12RED-IIa-3',
    learningCompetency:
      'Determine whether a system is in static equilibrium and calculate torques produced by forces applied at varying lever arms and angles.',
    detailedTerms: [
      {
        term: 'Torque',
        symbol: '$\\tau$',
        unit: '$\\text{N}\\cdot\\text{m}$',
        formulaLink: '$\\tau = r\\,F\\sin\\theta$',
        definition:
          'Rotational effectiveness of a force around a pivot axis; positive counterclockwise, negative clockwise.',
      },
      {
        term: 'Lever Arm',
        symbol: '$r_{\\perp}$',
        unit: '$\\text{m}$',
        formulaLink: '$r_{\\perp} = r\\sin\\theta$',
        definition:
          'Perpendicular distance from the pivot to the line of action of the force; zero when force passes straight through the hinge.',
      },
      {
        term: 'Static Equilibrium Conditions',
        symbol: '$\\sum\\vec{F}=0,\\;\\sum\\tau=0$',
        unit: '$\\text{N},\\;\\text{N}\\cdot\\text{m}$',
        formulaLink: 'Both net force AND net torque must vanish',
        definition:
          'Two independent requirements guaranteeing an object neither translates nor begins rotating.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Wrench Angle Efficiency',
        difficulty: 'Standard',
        problem:
          'A mechanic pulls with $80\\text{ N}$ at the end of a $0.30\\text{ m}$ wrench at $\\theta = 53^\\circ$ ($\\sin 53^\\circ = 0.80$). Find the torque and compare it to pulling perpendicularly ($90^\\circ$).',
        solutionSteps: [
          'At $53^\\circ$: $\\tau = (0.30)(80)(0.80) = 19.2\\text{ N}\\cdot\\text{m}$.',
          'At $90^\\circ$: $\\tau_{\\max} = (0.30)(80)(1) = 24.0\\text{ N}\\cdot\\text{m}$.',
        ],
        finalAnswer: '$19.2\\text{ N}\\cdot\\text{m}$ vs. $24.0\\text{ N}\\cdot\\text{m}$ at $90^\\circ$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Uniform Seesaw / Meterstick Balance',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A uniform $1.00\\text{ m}$ meterstick of mass $0.20\\text{ kg}$ (center of gravity at $50\\text{ cm}$) is pivoted at the $40\\text{ cm}$ mark. What hanging mass $m$ at the $10\\text{ cm}$ mark balances it horizontally?',
        solutionSteps: [
          'Stick weight pulls clockwise at $50 - 40 = 10\\text{ cm} = 0.10\\text{ m}$ to the right of pivot: $\\tau_{\\text{CW}} = (0.20\\,g)(0.10)$.',
          'Unknown mass pulls counterclockwise at $40 - 10 = 30\\text{ cm} = 0.30\\text{ m}$ to the left: $\\tau_{\\text{CCW}} = (m\\,g)(0.30)$.',
          'Equate torques (gravity $g$ cancels): $0.30\\,m = 0.20(0.10) \\implies m = \\frac{0.020}{0.30} \\approx 0.067\\text{ kg}$ ($67\\text{ g}$).',
        ],
        finalAnswer: '$m \\approx 0.067\\text{ kg}$ ($67\\text{ g}$)',
      },
    ],
    commonMistakes: [
      'Forgetting to include the weight of a uniform beam acting at its own geometric midpoint in equilibrium problems.',
      'Adding raw forces without multiplying each force by its distance $r_\\perp$ from the pivot.',
    ],
  },
  '2.10': {
    competencyCode: 'STEM_GP12RED-IIa-4',
    learningCompetency:
      'Calculate moment of inertia about an axis for point particles and rigid bodies and apply $\\sum\\tau = I\\alpha$.',
    detailedTerms: [
      {
        term: 'Moment of Inertia',
        symbol: '$I$',
        unit: '$\\text{kg}\\cdot\\text{m}^2$',
        formulaLink: '$I = \\sum m_i r_i^2$',
        definition:
          'Rotational analog of mass measuring how strongly a body resists changes in angular speed; depends heavily on how far mass sits from the axis ($r^2$).',
      },
      {
        term: 'Rotational Newton’s Second Law',
        symbol: '$\\sum\\tau = I\\alpha$',
        unit: '$\\text{N}\\cdot\\text{m}$',
        formulaLink: '$\\alpha = \\frac{\\sum\\tau}{I}$',
        definition:
          'Net external torque divided by moment of inertia yields angular acceleration in $\\text{rad/s}^2$.',
      },
      {
        term: 'Standard Shape Formulas',
        symbol: '$I_{\\text{hoop}},\\,I_{\\text{disk}},\\,I_{\\text{sphere}}$',
        unit: '$\\text{kg}\\cdot\\text{m}^2$',
        formulaLink: 'Hoop $MR^2$, Disk $\\frac{1}{2}MR^2$, Solid sphere $\\frac{2}{5}MR^2$',
        definition:
          'Bodies with mass concentrated near the rim have larger $I$ and roll down slopes more slowly than solid spheres of equal mass and radius.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Two Point Masses on a Light Rod',
        difficulty: 'Standard',
        problem:
          'Two $1.5\\text{ kg}$ spheres sit on opposite ends of a light $2.0\\text{ m}$ rod pivoted at its center ($r_1 = r_2 = 1.0\\text{ m}$). Find $I$ and the angular acceleration if a $6.0\\text{ N}\\cdot\\text{m}$ torque is applied.',
        solutionSteps: [
          'Moment of inertia: $I = 1.5(1.0)^2 + 1.5(1.0)^2 = 3.0\\text{ kg}\\cdot\\text{m}^2$.',
          'Angular acceleration: $\\alpha = \\frac{\\tau}{I} = \\frac{6.0}{3.0} = 2.0\\text{ rad/s}^2$.',
        ],
        finalAnswer: '$I = 3.0\\text{ kg}\\cdot\\text{m}^2$, $\\alpha = 2.0\\text{ rad/s}^2$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Hoop vs. Solid Disk Race',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A solid cylinder ($I = \\frac{1}{2}MR^2$) and a thin hoop ($I = MR^2$) of identical mass $4.0\\text{ kg}$ and radius $0.50\\text{ m}$ are released at the top of a ramp. Compare their moments of inertia and state which wins the race down the ramp.',
        solutionSteps: [
          'Solid disk: $I_{\\text{disk}} = \\frac{1}{2}(4.0)(0.50)^2 = 0.50\\text{ kg}\\cdot\\text{m}^2$.',
          'Hoop: $I_{\\text{hoop}} = (4.0)(0.50)^2 = 1.00\\text{ kg}\\cdot\\text{m}^2$.',
          'Because the solid disk has half the rotational inertia, less gravitational energy goes into spinning and more goes into translational speed $v$, so the solid disk wins.',
        ],
        finalAnswer: '$I_{\\text{disk}} = 0.50\\text{ kg}\\cdot\\text{m}^2 < I_{\\text{hoop}} = 1.00\\text{ kg}\\cdot\\text{m}^2$; solid disk wins',
      },
    ],
    commonMistakes: [
      'Forgetting to square distance $r$ in $I = \\sum m r^2$.',
      'Assuming a heavier solid sphere rolls down a frictionless-slip ramp slower than a light hoop—shape factor ($2/5$ vs $1$) determines the winner regardless of $M$ or $R$.',
    ],
  },
  '2.11': {
    competencyCode: 'STEM_GP12RED-IIa-8',
    learningCompetency:
      'Apply conservation of angular momentum to rotating systems whose moment of inertia changes in the absence of net external torque.',
    detailedTerms: [
      {
        term: 'Angular Momentum',
        symbol: '$L$',
        unit: '$\\text{kg}\\cdot\\text{m}^2/\\text{s}$',
        formulaLink: '$L = I\\omega$',
        definition:
          'Rotational quantity of motion equal to moment of inertia multiplied by angular velocity.',
      },
      {
        term: 'Conservation of Angular Momentum',
        symbol: '$I_i\\omega_i = I_f\\omega_f$',
        unit: '$\\text{kg}\\cdot\\text{m}^2/\\text{s}$',
        formulaLink: '$\\tau_{\\text{net}} = 0 \\implies \\Delta L = 0$',
        definition:
          'When net external torque is zero, shrinking $I$ (pulling arms in) causes $\\omega$ to increase proportionally.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Diver Tucking in Mid-Air',
        difficulty: 'Standard',
        problem:
          'A platform diver rotates in a layout position with $I_i = 16.0\\text{ kg}\\cdot\\text{m}^2$ at $\\omega_i = 2.0\\text{ rad/s}$, then tucks tightly so $I_f = 4.0\\text{ kg}\\cdot\\text{m}^2$. Find final spin rate $\\omega_f$.',
        solutionSteps: [
          'External torque about center of mass from gravity is zero: $I_i\\omega_i = I_f\\omega_f$.',
          '$\\omega_f = \\frac{(16.0)(2.0)}{4.0} = 8.0\\text{ rad/s}$.',
        ],
        finalAnswer: '$\\omega_f = 8.0\\text{ rad/s}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Kinetic Energy Increase During Tuck',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'For the diver in Example 2, compare initial and final rotational kinetic energy ($K_{\\text{rot}} = \\frac{1}{2}I\\omega^2$). Where does the extra energy come from?',
        solutionSteps: [
          'Initial $K_i = \\frac{1}{2}(16.0)(2.0)^2 = 32\\text{ J}$.',
          'Final $K_f = \\frac{1}{2}(4.0)(8.0)^2 = 128\\text{ J}$ ($4\\times$ larger!).',
          'Angular momentum is conserved, NOT kinetic energy; the diver’s internal muscles did $+96\\text{ J}$ of mechanical work pulling limbs inward.',
        ],
        finalAnswer: '$K_i = 32\\text{ J} \\to K_f = 128\\text{ J}$ (internal muscle work adds $+96\\text{ J}$)',
      },
    ],
    commonMistakes: [
      'Assuming rotational kinetic energy stays constant when a skater pulls their arms in—$L$ stays constant while $K_{\\text{rot}}$ increases.',
    ],
  },
  '2.12': {
    competencyCode: 'STEM_GP12PM-IIc-24',
    learningCompetency:
      'Relate amplitude, frequency, period, angular frequency, and damping/resonance in oscillating physical systems.',
    detailedTerms: [
      {
        term: 'Period',
        symbol: '$T$',
        unit: '$\\text{s}$',
        formulaLink: '$T = \\frac{1}{f} = \\frac{t_{\\text{total}}}{N_{\\text{cycles}}}$',
        definition:
          'Time required to complete one full back-and-forth oscillation cycle.',
      },
      {
        term: 'Frequency',
        symbol: '$f$',
        unit: '$\\text{Hz}$ ($\\text{s}^{-1}$)',
        formulaLink: '$f = \\frac{1}{T}$',
        definition:
          'Number of complete oscillation cycles occurring per second.',
      },
      {
        term: 'Angular Frequency',
        symbol: '$\\omega$',
        unit: '$\\text{rad/s}$',
        formulaLink: '$\\omega = 2\\pi f = \\frac{2\\pi}{T}$',
        definition:
          'Phase rate of oscillation in radians per second.',
      },
      {
        term: 'Resonance',
        symbol: '$f_{\\text{drive}} = f_0$',
        unit: '$\\text{Hz}$',
        formulaLink: 'Maximum amplitude transfer at matching frequency',
        definition:
          'Dramatic surge in oscillation amplitude when an external driving frequency matches a system’s natural frequency.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Heartbeat & Seismograph Timing',
        difficulty: 'Standard',
        problem:
          'A pendulum completes $20$ full swings in $40.0\\text{ s}$. Find its period $T$, frequency $f$, and angular frequency $\\omega$.',
        solutionSteps: [
          'Period: $T = \\frac{40.0\\text{ s}}{20} = 2.00\\text{ s}$.',
          'Frequency: $f = \\frac{1}{2.00} = 0.50\\text{ Hz}$.',
          'Angular frequency: $\\omega = 2\\pi(0.50) = \\pi \\approx 3.14\\text{ rad/s}$.',
        ],
        finalAnswer: '$T = 2.00\\text{ s}$, $f = 0.50\\text{ Hz}$, $\\omega \\approx 3.14\\text{ rad/s}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Earthquake Building Resonance',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A mid-rise building has a natural sway period $T_0 = 0.80\\text{ s}$. At what seismic wave frequency $f_{\\text{seismic}}$ is the structure most vulnerable to resonance amplification?',
        solutionSteps: [
          'Natural frequency: $f_0 = \\frac{1}{T_0} = \\frac{1}{0.80\\text{ s}} = 1.25\\text{ Hz}$.',
          'Resonance peaks when driving seismic waves match $f_0 = 1.25\\text{ Hz}$.',
        ],
        finalAnswer: '$f_{\\text{seismic}} = 1.25\\text{ Hz}$',
      },
    ],
    commonMistakes: [
      'Counting one half-swing (left-to-right only) as a full cycle—one period must return to the starting side moving in the same direction.',
      'Confusing frequency $f$ ($\\text{Hz}$) with angular frequency $\\omega = 2\\pi f$ ($\\text{rad/s}$).',
    ],
  },
  '2.13': {
    competencyCode: 'STEM_GP12PM-IIc-25',
    learningCompetency:
      'Calculate the period and frequency of spring-mass systems and simple pendulums undergoing small-amplitude Simple Harmonic Motion (SHM).',
    detailedTerms: [
      {
        term: 'Hooke’s Law Restoring Force',
        symbol: '$F_s$',
        unit: '$\\text{N}$',
        formulaLink: '$F_s = -k\\,x$',
        definition:
          'Linear restoring force proportional to displacement $x$ and directed opposite to displacement toward equilibrium.',
      },
      {
        term: 'Spring-Mass Period',
        symbol: '$T_{\\text{spring}}$',
        unit: '$\\text{s}$',
        formulaLink: '$T = 2\\pi\\sqrt{\\frac{m}{k}}$',
        definition:
          'Depends on mass $m$ and spring stiffness $k$; independent of amplitude $A$ and gravity $g$.',
      },
      {
        term: 'Simple Pendulum Period',
        symbol: '$T_{\\text{pend}}$',
        unit: '$\\text{s}$',
        formulaLink: '$T = 2\\pi\\sqrt{\\frac{L}{g}}$ (small angles $\\theta \\lesssim 15^\\circ$)',
        definition:
          'Depends ONLY on string length $L$ and gravity $g$—independent of bob mass or small swing angle.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Scaling Spring Mass',
        difficulty: 'Standard',
        problem:
          'A $0.50\\text{ kg}$ block on a spring oscillates with $T_1 = 0.80\\text{ s}$. What mass $m_2$ is needed to double the period to $1.60\\text{ s}$?',
        solutionSteps: [
          'Since $T \\propto \\sqrt{m}$, doubling $T$ requires quadrupling mass ($2^2 = 4$).',
          '$m_2 = 4 \\times 0.50\\text{ kg} = 2.00\\text{ kg}$.',
        ],
        finalAnswer: '$m_2 = 2.00\\text{ kg}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Designing a 1.00-Second Lab Pendulum',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'What pendulum length $L$ gives a half-period (tick-tock) of $1.00\\text{ s}$, i.e., full period $T = 2.00\\text{ s}$ at $g = 9.81\\text{ m/s}^2$? Does doubling bob mass change $T$?',
        solutionSteps: [
          'Rearrange $T = 2\\pi\\sqrt{L/g}$ for $L$: $L = \\frac{g T^2}{4\\pi^2}$.',
          'Substitute: $L = \\frac{9.81 \\times (2.00)^2}{4\\pi^2} = \\frac{39.24}{39.478} \\approx 0.994\\text{ m}$.',
          'Doubling bob mass has NO effect on $T$ because $m$ cancels in torque/restoring force.',
        ],
        finalAnswer: '$L \\approx 0.994\\text{ m}$; changing bob mass leaves $T$ unchanged',
      },
    ],
    commonMistakes: [
      'Thinking a heavier pendulum bob swings faster—mass does NOT appear in $T = 2\\pi\\sqrt{L/g}$.',
      'Forgetting that quadrupling $L$ or $m$ only doubles period $T$ because of the square root.',
    ],
  },
  '2.14': {
    competencyCode: 'STEM_GP12PM-IIc-26',
    learningCompetency:
      'Determine instantaneous displacement, velocity, and acceleration of a particle in SHM as functions of time and position.',
    detailedTerms: [
      {
        term: 'SHM Position Function',
        symbol: '$x(t)$',
        unit: '$\\text{m}$',
        formulaLink: '$x(t) = A\\cos(\\omega t + \\phi)$',
        definition:
          'Sinusoidal position bounded between $-A$ and $+A$.',
      },
      {
        term: 'Maximum Speed & Acceleration',
        symbol: '$v_{\\max},\\, a_{\\max}$',
        unit: '$\\text{m/s},\\; \\text{m/s}^2$',
        formulaLink: '$v_{\\max} = \\omega A,\\; a_{\\max} = \\omega^2 A$',
        definition:
          'Peak speed occurs at equilibrium ($x=0$, where $a=0$); peak acceleration occurs at turning endpoints ($x=\\pm A$, where $v=0$).',
      },
      {
        term: 'Energy Conservation in SHM',
        symbol: '$E_{\\text{SHM}}$',
        unit: '$\\text{J}$',
        formulaLink: '$E = \\frac{1}{2}kA^2 = \\frac{1}{2}mv^2 + \\frac{1}{2}kx^2$',
        definition:
          'Total mechanical energy continuously swaps between elastic potential energy at endpoints and kinetic energy at center.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Extracting $A, \\omega, v_{\\max}, a_{\\max}$ from $x(t)$',
        difficulty: 'Standard',
        problem:
          'A glider obeys $x(t) = 0.080\\cos(5.0t)\\text{ m}$. Find amplitude $A$, period $T$, maximum speed $v_{\\max}$, and maximum acceleration $a_{\\max}$.',
        solutionSteps: [
          'Read directly: $A = 0.080\\text{ m}$ and $\\omega = 5.0\\text{ rad/s}$.',
          'Period: $T = \\frac{2\\pi}{5.0} \\approx 1.26\\text{ s}$.',
          'Peak speed: $v_{\\max} = \\omega A = (5.0)(0.080) = 0.40\\text{ m/s}$.',
          'Peak acceleration: $a_{\\max} = \\omega^2 A = (25)(0.080) = 2.00\\text{ m/s}^2$.',
        ],
        finalAnswer: '$A = 0.080\\text{ m}$, $T \\approx 1.26\\text{ s}$, $v_{\\max} = 0.40\\text{ m/s}$, $a_{\\max} = 2.00\\text{ m/s}^2$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Instantaneous Acceleration & Restoring State',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'For $x(t) = 0.12\\cos(4.0t)\\text{ m}$ ($t$ in seconds), evaluate position and acceleration when $x = -0.060\\text{ m}$, and identify where speed is maximum.',
        solutionSteps: [
          'Use $a = -\\omega^2 x$: $a = -(4.0)^2(-0.060) = +0.96\\text{ m/s}^2$ (pointing back toward center $+x$!).',
          'Maximum speed occurs at $x = 0$: $v_{\\max} = \\omega A = (4.0)(0.12) = 0.48\\text{ m/s}$.',
        ],
        finalAnswer: '$a = +0.96\\text{ m/s}^2$ at $x = -0.060\\text{ m}$; peak speed $0.48\\text{ m/s}$ at $x = 0$',
      },
    ],
    commonMistakes: [
      'Evaluating $\\cos(\\omega t)$ or $\\sin(\\omega t)$ with the calculator left in Degree mode instead of Radian mode!',
      'Thinking acceleration is zero when speed is zero—at turning points $v=0$ while $|a| = \\omega^2 A$ is at its maximum!',
    ],
  },
};
