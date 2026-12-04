import type { LessonDepedEnrichment } from './depedStandards';

export const ENRICHMENT_PHYSICS_2: Record<string, LessonDepedEnrichment> = {
  '3.1': {
    competencyCode: 'STEM_GP12G-IIb-16',
    learningCompetency:
      'Use Newton’s law of universal gravitation to infer gravitational force, local gravitational field $g$, and circular satellite orbital speed.',
    detailedTerms: [
      {
        term: 'Universal Gravitational Constant',
        symbol: '$G$',
        unit: '$6.674 \\times 10^{-11}\\text{ N}\\cdot\\text{m}^2/\\text{kg}^2$',
        formulaLink: '$F_g = \\frac{G m_1 m_2}{r^2}$',
        definition:
          'Fundamental proportionality constant governing gravitational attraction between every pair of masses across the universe.',
      },
      {
        term: 'Center-to-Center Distance',
        symbol: '$r$',
        unit: '$\\text{m}$',
        formulaLink: '$r = R_{\\text{planet}} + h_{\\text{altitude}}$',
        definition:
          'Radial separation measured between the centers of mass of two bodies—NOT height above Earth’s surface alone.',
      },
      {
        term: 'Circular Orbital Speed',
        symbol: '$v_{\\text{orbit}}$',
        unit: '$\\text{m/s}$',
        formulaLink: '$v_{\\text{orbit}} = \\sqrt{\\frac{GM}{r}}$',
        definition:
          'Speed keeping a satellite in free-fall around a planet of mass $M$; independent of the satellite’s own mass.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Inverse-Square Weight at Altitude',
        difficulty: 'Standard',
        problem:
          'An astronaut weighs $600\\text{ N}$ on Earth’s surface ($r = R_E$). What is the gravitational force on that astronaut at altitude $h = R_E$ (center distance $r = 2R_E$)?',
        solutionSteps: [
          'Gravity obeys $F_g \\propto 1/r^2$. Doubling $r$ reduces force by $1/2^2 = 1/4$.',
          '$F_g = 600\\text{ N} / 4 = 150\\text{ N}$.',
        ],
        finalAnswer: '$F_g = 150\\text{ N}$ (weight drops to one-fourth)',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Diwata Microsatellite Orbital Speed',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'Estimate the circular orbital speed of a Philippine microsatellite orbiting $h = 420\\text{ km}$ above Earth ($M_E = 5.97 \\times 10^{24}\\text{ kg}$, $R_E = 6.37 \\times 10^6\\text{ m}$, $G = 6.67 \\times 10^{-11}\\text{ N}\\cdot\\text{m}^2/\\text{kg}^2$).',
        solutionSteps: [
          'Find center-to-center radius: $r = 6.37 \\times 10^6 + 4.20 \\times 10^5 = 6.79 \\times 10^6\\text{ m}$.',
          'Compute $v_{\\text{orbit}} = \\sqrt{\\frac{(6.67\\times 10^{-11})(5.97\\times 10^{24})}{6.79\\times 10^6}} = \\sqrt{5.864 \\times 10^7} \\approx 7,658\\text{ m/s}$ ($7.66\\text{ km/s}$).',
        ],
        finalAnswer: '$v_{\\text{orbit}} \\approx 7.66\\text{ km/s}$',
      },
    ],
    commonMistakes: [
      'Using altitude $h$ instead of total center-to-center radius $r = R_E + h$ in $F_g$ or $v_{\\text{orbit}}$.',
      'Saying astronauts in orbit experience "zero gravity"—gravity is still ~88% as strong at $420\\text{ km}$; they feel weightless due to continuous free fall!',
    ],
  },
  '3.2': {
    competencyCode: 'STEM_GP12G-IIc-20',
    learningCompetency:
      'Discuss gravitational potential energy $U_g = -GMm/r$ at astronomical scales and calculate escape velocity from a planet.',
    detailedTerms: [
      {
        term: 'Universal Gravitational Potential Energy',
        symbol: '$U_g$',
        unit: '$\\text{J}$',
        formulaLink: '$U_g = -\\frac{G M m}{r}$ (zero at $r\\to\\infty$)',
        definition:
          'Negative bound-state energy between two masses; becomes less negative (increases) as objects separate farther apart.',
      },
      {
        term: 'Escape Velocity',
        symbol: '$v_{\\text{esc}}$',
        unit: '$\\text{m/s}$',
        formulaLink: '$v_{\\text{esc}} = \\sqrt{\\frac{2GM}{R}} = \\sqrt{2}\\,v_{\\text{orbit}}$',
        definition:
          'Minimum launch speed from surface radius $R$ required to escape a planet’s gravity well with zero leftover speed at infinity.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Escape Speed Ratio',
        difficulty: 'Standard',
        problem:
          'Earth’s escape velocity is $11.2\\text{ km/s}$. Find the escape velocity of a fictional exoplanet with $4\\times$ Earth’s mass and $2\\times$ Earth’s radius.',
        solutionSteps: [
          'Use scaling: $v_{\\text{esc}} \\propto \\sqrt{M/R} = \\sqrt{4/2} = \\sqrt{2} \\approx 1.414$.',
          'Multiply: $v_{\\text{esc}} = 11.2\\text{ km/s} \\times 1.414 \\approx 15.8\\text{ km/s}$.',
        ],
        finalAnswer: '$v_{\\text{esc}} \\approx 15.8\\text{ km/s}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Lifting a Probe From Surface to $2R_E$',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'How much work $\\Delta U_g$ is needed to lift a $500\\text{ kg}$ spacecraft from Earth’s surface ($r_i = R_E$) to $r_f = 2R_E$, using $GM_E/R_E = 6.25 \\times 10^7\\text{ J/kg}$?',
        solutionSteps: [
          'Write $\\Delta U_g = U_f - U_i = -\\frac{GM_E m}{2R_E} - \\left(-\\frac{GM_E m}{R_E}\\right) = +\\frac{GM_E m}{2R_E}$.',
          'Substitute: $\\Delta U_g = \\frac{1}{2}(6.25 \\times 10^7\\text{ J/kg})(500\\text{ kg}) = 1.56 \\times 10^{10}\\text{ J}$ ($15.6\\text{ GJ}$).',
        ],
        finalAnswer: '$\\Delta U_g = 1.56 \\times 10^{10}\\text{ J}$',
      },
    ],
    commonMistakes: [
      'Dropping the negative sign in $U_g = -GMm/r$ or applying flat-Earth $mgh$ across thousands of kilometers.',
    ],
  },
  '3.3': {
    competencyCode: 'STEM_GP12FM-IIf-40',
    learningCompetency:
      'Relate macroscopic fluid flow under shear stress, viscosity, compressibility, and surface tension to everyday Philippine fluid phenomena.',
    detailedTerms: [
      {
        term: 'Fluid',
        symbol: 'Liquids & Gases',
        unit: 'Deforms continuously',
        formulaLink: 'Zero static shear rigidity',
        definition:
          'Any substance (liquid or gas) that flows continuously when subjected to even a tiny shear (sideways) stress.',
      },
      {
        term: 'Viscosity',
        symbol: '$\\eta$',
        unit: '$\\text{Pa}\\cdot\\text{s}$',
        formulaLink: 'Internal fluid friction between moving layers',
        definition:
          'Measure of a fluid’s resistance to flowing or pouring (e.g., cooking oil/honey vs. water).',
      },
      {
        term: 'Surface Tension',
        symbol: '$\\gamma$',
        unit: '$\\text{N/m}$',
        formulaLink: '$\\gamma = \\frac{F}{L}$ along surface film',
        definition:
          'Cohesive inward pull among surface liquid molecules creating an elastic-like skin supporting water striders or floating needles.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Surface Tension Needle Support',
        difficulty: 'Standard',
        problem:
          'A thin $0.040\\text{ m}$ sewing needle floats horizontally on clean water ($\\gamma = 0.072\\text{ N/m}$), touching water along two $0.040\\text{ m}$ edges (total perimeter length $L = 2 \\times 0.040 = 0.080\\text{ m}$). Estimate the maximum upward surface-tension force.',
        solutionSteps: [
          'Use $F_{\\max} = \\gamma L = (0.072\\text{ N/m})(0.080\\text{ m}) = 5.76 \\times 10^{-3}\\text{ N}$.',
          'Adding soap lowers $\\gamma$ drastically, causing the needle to sink immediately.',
        ],
        finalAnswer: '$F_{\\max} \\approx 5.76 \\times 10^{-3}\\text{ N}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Compressibility in Hydraulics vs. Pneumatics',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'Why do Jeepney brake lines use nearly incompressible brake fluid (liquid) instead of compressed air (gas), and why does bleeding trapped air bubbles restore braking stiffness?',
        solutionSteps: [
          'Liquids have closely packed molecules with near-zero compressibility, so pedal pressure transmits nearly instantaneously to brake calipers.',
          'Trapped gas bubbles compress markedly under pressure, absorbing pedal travel instead of clamping brake shoes ("spongy brakes").',
        ],
        finalAnswer: 'Liquids transmit pressure directly due to negligible compressibility; gas bubbles absorb stroke volume',
      },
    ],
    commonMistakes: [
      'Calling only liquids "fluids"—air, steam, and all gases are true fluids governed by hydrostatics and Bernoulli’s law.',
      'Confusing density ($\\text{kg/m}^3$) with viscosity (flow resistance): cooking oil is MORE viscous than water yet LESS dense!',
    ],
  },
  '3.4': {
    competencyCode: 'STEM_GP12FM-IIf-42',
    learningCompetency:
      'Relate density, specific gravity, mass, and volume to fluid pressure and apply $P = P_0 + \\rho g h$ to depth problems.',
    detailedTerms: [
      {
        term: 'Mass Density',
        symbol: '$\\rho$',
        unit: '$\\text{kg/m}^3$',
        formulaLink: '$\\rho = \\frac{m}{V}$ ($\\rho_{\\text{water}} = 1000\\text{ kg/m}^3$)',
        definition:
          'Mass contained per unit volume; equal to $1.00\\text{ g/cm}^3 = 1000\\text{ kg/m}^3$ for pure water.',
      },
      {
        term: 'Specific Gravity',
        symbol: '$\\text{SG}$',
        unit: 'Dimensionless',
        formulaLink: '$\\text{SG} = \\frac{\\rho_{\\text{substance}}}{\\rho_{\\text{water}}}$',
        definition:
          'Ratio of a material’s density to fresh water; seawater has $\\text{SG} \\approx 1.025$ ($1025\\text{ kg/m}^3$).',
      },
      {
        term: 'Absolute vs. Gauge Pressure',
        symbol: '$P, P_{\\text{gauge}}$',
        unit: '$\\text{Pa}$ ($\\text{N/m}^2$)',
        formulaLink: '$P_{\\text{abs}} = P_0 + \\rho g h,\\; P_{\\text{gauge}} = \\rho g h$',
        definition:
          'Absolute pressure includes surface atmospheric pressure ($P_0 = 1.013 \\times 10^5\\text{ Pa}$), whereas gauge pressure measures only the excess $\\rho g h$.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Swimming Pool Depth Pressure',
        difficulty: 'Standard',
        problem:
          'Find both the gauge pressure and absolute pressure at the bottom of a $4.0\\text{ m}$ deep freshwater diving pool ($\\rho = 1000\\text{ kg/m}^3$, $g = 9.8\\text{ m/s}^2$, $P_0 = 101.3\\text{ kPa}$).',
        solutionSteps: [
          'Gauge pressure: $P_{\\text{gauge}} = \\rho g h = (1000)(9.8)(4.0) = 39,200\\text{ Pa} = 39.2\\text{ kPa}$.',
          'Absolute pressure: $P_{\\text{abs}} = 101.3 + 39.2 = 140.5\\text{ kPa}$.',
        ],
        finalAnswer: '$P_{\\text{gauge}} = 39.2\\text{ kPa}$, $P_{\\text{abs}} = 140.5\\text{ kPa}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Hydrostatic Paradox & Dam Wall Force',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'Two water tanks both have depth $h = 5.0\\text{ m}$ and identical flat bottom area $A = 2.0\\text{ m}^2$, though Tank B holds $3\\times$ wider water at the top. Compare the water force on each tank floor ($\\rho = 1000\\text{ kg/m}^3$).',
        solutionSteps: [
          'Hydrostatic pressure at depth depends strictly on vertical depth $h$, NOT total volume or container width: $P_{\\text{gauge}} = (1000)(9.8)(5.0) = 49,000\\text{ Pa}$.',
          'Floor force from water: $F = P_{\\text{gauge}} A = 49,000 \\times 2.0 = 98,000\\text{ N}$ on BOTH floors!',
        ],
        finalAnswer: 'Equal force $98,000\\text{ N}$ on both tank floors',
      },
    ],
    commonMistakes: [
      'Using slanted pipe length instead of vertical depth $h$ in $P = P_0 + \\rho g h$.',
      'Forgetting to convert $\\text{g/cm}^3$ to $\\text{kg/m}^3$ (multiply by $1000$) when using SI pascals.',
    ],
  },
  '3.5': {
    competencyCode: 'STEM_GP12FM-IIf-43',
    learningCompetency:
      'Apply Pascal’s principle in analyzing hydraulic lifts, brakes, and fluid-pressure transmission systems.',
    detailedTerms: [
      {
        term: 'Pascal’s Principle',
        symbol: '$\\Delta P_1 = \\Delta P_2$',
        unit: '$\\text{Pa}$',
        formulaLink: '$\\frac{F_1}{A_1} = \\frac{F_2}{A_2}$',
        definition:
          'Any external pressure change applied to an enclosed, incompressible fluid is transmitted undiminished to every point in the fluid and container walls.',
      },
      {
        term: 'Hydraulic Force Multiplication vs. Work',
        symbol: '$\\frac{A_2}{A_1}$',
        unit: 'Force ratio',
        formulaLink: '$F_2 = F_1\\left(\\frac{d_2}{d_1}\\right)^2,\\; F_1 x_1 = F_2 x_2$',
        definition:
          'Output force scales with area ratio (diameter squared), while work/volume conservation requires pushing the small piston farther ($x_1 > x_2$).',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Diameter Scaling in a Hydraulic Jack',
        difficulty: 'Standard',
        problem:
          'A vulcanizing shop hydraulic jack has input piston diameter $d_1 = 2.0\\text{ cm}$ and output ram diameter $d_2 = 16.0\\text{ cm}$. What input force $F_1$ lifts a $12,800\\text{ N}$ SUV?',
        solutionSteps: [
          'Area ratio equals diameter ratio squared: $\\frac{A_2}{A_1} = \\left(\\frac{16.0}{2.0}\\right)^2 = 8^2 = 64$.',
          'Solve $F_1 = \\frac{F_2}{64} = \\frac{12,800}{64} = 200\\text{ N}$.',
        ],
        finalAnswer: '$F_1 = 200\\text{ N}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Piston Stroke Conservation',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'Using the same $64:1$ hydraulic jack ($F_1 = 200\\text{ N}$ lifting $F_2 = 12,800\\text{ N}$), how far must the mechanic pump the small piston down to raise the SUV by $x_2 = 5.0\\text{ cm}$?',
        solutionSteps: [
          'Equal displaced fluid volume $A_1 x_1 = A_2 x_2$: $x_1 = \\frac{A_2}{A_1} x_2 = 64 \\times 5.0\\text{ cm} = 320\\text{ cm} = 3.20\\text{ m}$ (achieved over multiple lever strokes!).',
          'Check work conservation: $W_1 = (200)(3.20) = 640\\text{ J} = W_2 = (12,800)(0.050)$.',
        ],
        finalAnswer: '$x_1 = 3.20\\text{ m}$ total pump travel ($W = 640\\text{ J}$ conserved)',
      },
    ],
    commonMistakes: [
      'Dividing by diameter ratio $d_2/d_1$ instead of $(d_2/d_1)^2$ when piston diameters (not areas) are given.',
      'Thinking hydraulic lifts create free energy—they multiply force at the exact expense of distance moved.',
    ],
  },
  '3.6': {
    competencyCode: 'STEM_GP12FM-IIf-45',
    learningCompetency:
      'Apply Archimedes’ principle and the concept of buoyancy to floating, submerged, and apparent-weight problems.',
    detailedTerms: [
      {
        term: 'Buoyant Force',
        symbol: '$F_B$',
        unit: '$\\text{N}$',
        formulaLink: '$F_B = \\rho_{\\text{fluid}}\\,V_{\\text{sub}}\\,g$',
        definition:
          'Upward hydrostatic force exerted by a fluid equal in magnitude to the weight of the fluid displaced by the submerged portion of the object.',
      },
      {
        term: 'Apparent Weight in Fluid',
        symbol: '$W_{\\text{app}}$',
        unit: '$\\text{N}$',
        formulaLink: '$W_{\\text{app}} = W_{\\text{air}} - F_B$',
        definition:
          'Spring-scale tension supporting a submerged object; loss of apparent weight equals the weight of displaced fluid.',
      },
      {
        term: 'Floating Condition',
        symbol: '$\\frac{V_{\\text{sub}}}{V_{\\text{obj}}}$',
        unit: 'Submerged fraction',
        formulaLink: '$\\frac{V_{\\text{sub}}}{V_{\\text{obj}}} = \\frac{\\rho_{\\text{obj}}}{\\rho_{\\text{fluid}}}$',
        definition:
          'For a freely floating body, buoyant force exactly balances total weight ($F_B = m_{\\text{obj}} g$).',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Floating Iceberg Fraction',
        difficulty: 'Standard',
        problem:
          'Glacial ice has density $\\rho_{\\text{ice}} = 917\\text{ kg/m}^3$ in seawater ($\\rho_{\\text{sea}} = 1025\\text{ kg/m}^3$). What percentage of the iceberg lies underwater?',
        solutionSteps: [
          'Equate weight to buoyancy: $\\rho_{\\text{ice}} V g = \\rho_{\\text{sea}} V_{\\text{sub}} g$.',
          'Submerged fraction: $\\frac{V_{\\text{sub}}}{V} = \\frac{917}{1025} \\approx 0.895 = 89.5\\%$.',
        ],
        finalAnswer: '$89.5\\%$ submerged (only $10.5\\%$ above water)',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Identifying Unknown Alloy by Apparent Weight',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A metal crown weighs $14.7\\text{ N}$ in air and $13.4\\text{ N}$ when fully submerged in fresh water ($\\rho_w = 1000\\text{ kg/m}^3$, $g = 9.8\\text{ m/s}^2$). Find its volume and density to test if it is pure gold ($19,300\\text{ kg/m}^3$).',
        solutionSteps: [
          'Buoyant force: $F_B = 14.7 - 13.4 = 1.30\\text{ N}$.',
          'Volume displaced: $V = \\frac{F_B}{\\rho_w g} = \\frac{1.30}{1000 \\times 9.8} = 1.327 \\times 10^{-4}\\text{ m}^3$.',
          'Mass of crown: $m = \\frac{14.7}{9.8} = 1.50\\text{ kg}$.',
          'Density: $\\rho = \\frac{m}{V} = \\frac{1.50}{1.327 \\times 10^{-4}} \\approx 11,300\\text{ kg/m}^3$ (lead-like alloy, NOT pure gold!).',
        ],
        finalAnswer: '$V = 1.33 \\times 10^{-4}\\text{ m}^3$, $\\rho \\approx 11,300\\text{ kg/m}^3$ (not pure gold)',
      },
    ],
    commonMistakes: [
      'Using $\\rho_{\\text{object}}$ instead of $\\rho_{\\text{fluid}}$ inside $F_B = \\rho_{\\text{fluid}} V_{\\text{sub}} g$.',
      'Saying two identical-volume submerged blocks (aluminum vs. lead) feel different buoyant forces—when both are fully submerged, they displace equal fluid volume so $F_B$ is identical!',
    ],
  },
  '3.7': {
    competencyCode: 'STEM_GP12FM-IIg-50',
    learningCompetency:
      'Relate steady vs. turbulent flow and apply the continuity equation $A_1 v_1 = A_2 v_2$ to incompressible fluids in pipes and nozzles.',
    detailedTerms: [
      {
        term: 'Volumetric Flow Rate',
        symbol: '$Q$',
        unit: '$\\text{m}^3/\\text{s}$',
        formulaLink: '$Q = \\frac{V}{t} = A\\,v$',
        definition:
          'Volume of fluid crossing a pipe cross-section per second.',
      },
      {
        term: 'Continuity Equation',
        symbol: '$A_1 v_1 = A_2 v_2$',
        unit: 'Conserved volume rate',
        formulaLink: '$v_2 = v_1 \\left(\\frac{d_1}{d_2}\\right)^2$',
        definition:
          'For steady incompressible flow, narrowing a pipe forces fluid velocity to speed up inversely with cross-sectional area.',
      },
      {
        term: 'Laminar vs. Turbulent Flow',
        symbol: 'Streamlines',
        unit: 'Flow regime',
        formulaLink: 'Smooth layered paths vs. swirling eddies',
        definition:
          'Laminar flow follows smooth non-crossing streamlines at low speeds, while turbulent flow develops irregular chaotic vortices past critical velocity.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Garden Hose Nozzle Constriction',
        difficulty: 'Standard',
        problem:
          'Water flows at $1.2\\text{ m/s}$ through a hose of radius $r_1 = 1.5\\text{ cm}$ and exits a nozzle of radius $r_2 = 0.50\\text{ cm}$. Find exit speed $v_2$.',
        solutionSteps: [
          'Use radius-squared scaling: $v_2 = v_1 \\left(\\frac{r_1}{r_2}\\right)^2 = 1.2 \\left(\\frac{1.5}{0.50}\\right)^2$.',
          'Evaluate: $v_2 = 1.2 \\times 3^2 = 10.8\\text{ m/s}$.',
        ],
        finalAnswer: '$v_2 = 10.8\\text{ m/s}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Branched Capillary / Manifold Split',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'An irrigation main pipe ($A_1 = 12\\text{ cm}^2$, speed $v_1 = 2.5\\text{ m/s}$) splits equally into $5$ smaller drip lines, each with area $A_2 = 1.0\\text{ cm}^2$. Find the water speed in each drip line.',
        solutionSteps: [
          'Total inflow rate: $Q_{\\text{in}} = A_1 v_1 = 12 \\times 2.5 = 30\\text{ cm}^2\\cdot\\text{m/s}$.',
          'Equate to $5$ parallel outlets: $5 A_2 v_2 = 30 \\implies 5(1.0)v_2 = 30 \\implies v_2 = 6.0\\text{ m/s}$.',
        ],
        finalAnswer: '$v_2 = 6.0\\text{ m/s}$ in each drip line',
      },
    ],
    commonMistakes: [
      'Scaling velocity inversely with radius $r_1/r_2$ instead of $(r_1/r_2)^2$ when pipe radius or diameter changes.',
    ],
  },
  '3.8': {
    competencyCode: 'STEM_GP12FM-IIg-51',
    learningCompetency:
      'Apply Bernoulli’s principle to relate fluid pressure, speed, and elevation in Venturi pipes, airfoils, and storm-roof uplift.',
    detailedTerms: [
      {
        term: 'Bernoulli’s Equation',
        symbol: '$P + \\frac{1}{2}\\rho v^2 + \\rho g y$',
        unit: '$\\text{Pa}$ ($\\text{J/m}^3$)',
        formulaLink: '$P_1 + \\frac{1}{2}\\rho v_1^2 + \\rho g y_1 = P_2 + \\frac{1}{2}\\rho v_2^2 + \\rho g y_2$',
        definition:
          'Conservation of mechanical energy per unit volume for steady, non-viscous, incompressible fluid flow.',
      },
      {
        term: 'Dynamic Pressure',
        symbol: '$\\frac{1}{2}\\rho v^2$',
        unit: '$\\text{Pa}$',
        formulaLink: 'Speeds up $\\implies$ static pressure $P$ drops',
        definition:
          'Kinetic energy per unit volume of moving fluid; higher flow speed leaves less energy for static outward pressure.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Typhoon Roof Uplift Force',
        difficulty: 'Standard',
        problem:
          'During a typhoon, air rushes horizontally over a flat $80\\text{ m}^2$ roof at $v_2 = 40\\text{ m/s}$ while indoor air beneath the roof is still ($v_1 = 0$, $\\rho_{\\text{air}} = 1.25\\text{ kg/m}^3$). Find the upward pressure difference $\\Delta P$ and net lift force on the roof.',
        solutionSteps: [
          'At same height ($y_1 \\approx y_2$): $P_1 - P_2 = \\frac{1}{2}\\rho (v_2^2 - v_1^2) = 0.5(1.25)(40^2) = 1,000\\text{ Pa}$.',
          'Upward lift force: $F = \\Delta P \\cdot A = 1,000 \\times 80 = 80,000\\text{ N}$ ($80\\text{ kN}$)!',
        ],
        finalAnswer: '$\\Delta P = 1,000\\text{ Pa}$, $F_{\\text{lift}} = 80\\text{ kN}$ upward',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Elevated Pipe Pressure Change',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'Water ($\\rho = 1000\\text{ kg/m}^3$) enters a basement pipe ($y_1 = 0$) at $P_1 = 2.00 \\times 10^5\\text{ Pa}$ and $v_1 = 2.0\\text{ m/s}$, rising to an upper floor ($y_2 = 6.0\\text{ m}$) where a narrower section increases speed to $v_2 = 4.0\\text{ m/s}$. Find $P_2$ ($g = 9.8\\text{ m/s}^2$).',
        solutionSteps: [
          'Compute $P_2 = P_1 + \\frac{1}{2}\\rho(v_1^2 - v_2^2) - \\rho g(y_2 - y_1)$.',
          'Kinetic term: $0.5(1000)(4 - 16) = -6,000\\text{ Pa}$.',
          'Elevation term: $-(1000)(9.8)(6.0) = -58,800\\text{ Pa}$.',
          '$P_2 = 200,000 - 6,000 - 58,800 = 135,200\\text{ Pa} = 135.2\\text{ kPa}$.',
        ],
        finalAnswer: '$P_2 = 135.2\\text{ kPa}$',
      },
    ],
    commonMistakes: [
      'Thinking faster-moving fluid creates HIGHER internal pressure—in a constriction, faster flow lowers static pressure $P$!',
      'Using $\\text{g/cm}^3$ instead of $\\text{kg/m}^3$ in $\\frac{1}{2}\\rho v^2$ and $\\rho g y$.',
    ],
  },
  '3.9': {
    competencyCode: 'STEM_GP12FM-IIg-53',
    learningCompetency:
      'Solve integrated problems combining hydrostatic pressure, buoyancy, continuity, and Bernoulli’s theorem (including Torricelli’s efflux speed).',
    detailedTerms: [
      {
        term: 'Torricelli’s Theorem',
        symbol: '$v_{\\text{efflux}}$',
        unit: '$\\text{m/s}$',
        formulaLink: '$v = \\sqrt{2gh}$ (open tank hole depth $h$)',
        definition:
          'Special case of Bernoulli’s equation showing fluid streaming out of a small hole at depth $h$ exits with the same speed as a ball dropped freely through height $h$.',
      },
      {
        term: 'Fluid Model Checklist',
        symbol: 'Static vs. Flowing',
        unit: 'Diagnostic step',
        formulaLink: 'At rest $\\to P_0+\\rho gh$ & $F_B$; Flowing $\\to A_1v_1=A_2v_2$ & Bernoulli',
        definition:
          'Identifying whether fluid is stationary or steadily moving prevents misapplying Pascal/hydrostatics when kinetic energy $\\frac{1}{2}\\rho v^2$ changes.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Venturi Speed Meter',
        difficulty: 'Standard',
        problem:
          'Water flows through a horizontal pipe from wide area $A_1 = 20\\text{ cm}^2$ into a throat $A_2 = 10\\text{ cm}^2$, causing pressure to drop by $\\Delta P = 6,000\\text{ Pa}$. Find speed $v_1$ ($\\rho = 1000\\text{ kg/m}^3$).',
        solutionSteps: [
          'By continuity: $v_2 = (20/10)v_1 = 2v_1$.',
          'Bernoulli pressure drop: $P_1 - P_2 = \\frac{1}{2}\\rho(v_2^2 - v_1^2) \\implies 6000 = 500(4v_1^2 - v_1^2) = 1500 v_1^2$.',
          '$v_1^2 = 4.0 \\implies v_1 = 2.0\\text{ m/s}$ ($v_2 = 4.0\\text{ m/s}$).',
        ],
        finalAnswer: '$v_1 = 2.0\\text{ m/s}$, $v_2 = 4.0\\text{ m/s}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Elevated Cistern Spout & Horizontal Jet',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'An open rooftop water tank has water $h = 5.0\\text{ m}$ above a small tap opening, and the tap sits $y = 4.9\\text{ m}$ above the courtyard. How fast does water exit the tap, and how far horizontally does it hit the ground ($g = 9.8\\text{ m/s}^2$)?',
        solutionSteps: [
          'Torricelli exit speed: $v = \\sqrt{2gh} = \\sqrt{2(9.8)(5.0)} = \\sqrt{98} \\approx 9.90\\text{ m/s}$.',
          'Projectile fall time: $4.9 = \\frac{1}{2}(9.8)t^2 \\implies t = 1.00\\text{ s}$.',
          'Horizontal landing distance: $x = v\\,t = 9.90 \\times 1.00 = 9.90\\text{ m}$.',
        ],
        finalAnswer: '$v = 9.90\\text{ m/s}$, hits ground $9.90\\text{ m}$ away',
      },
    ],
    commonMistakes: [
      'Confusing tank water depth $h$ (above the hole) with ground height $y$ (below the hole) when pairing Torricelli’s law with projectile landing.',
    ],
  },
  '3.10': {
    competencyCode: 'STEM_GP12TH-IIh-55',
    learningCompetency:
      'Explain conduction, convection, and radiation heat-transfer mechanisms and solve steady-state thermal conduction rate problems.',
    detailedTerms: [
      {
        term: 'Thermal Conduction Rate',
        symbol: '$H = Q/t$',
        unit: '$\\text{W}$ ($\\text{J/s}$)',
        formulaLink: '$H = \\frac{k A \\Delta T}{L}$',
        definition:
          'Rate of heat transfer through direct molecular collisions across a solid wall of thermal conductivity $k$, area $A$, thickness $L$, and temperature difference $\\Delta T$.',
      },
      {
        term: 'Thermal Convection',
        symbol: 'Fluid circulation',
        unit: '$\\text{W}$',
        formulaLink: 'Buoyancy-driven hot-fluid rise & cool-fluid sink',
        definition:
          'Bulk movement of heated fluids driving sea/land breezes, typhoon formation, and boiling water circulation.',
      },
      {
        term: 'Thermal Radiation',
        symbol: '$P_{\\text{rad}}$',
        unit: '$\\text{W}$',
        formulaLink: '$P = \\varepsilon \\sigma A T^4$ (Stefan-Boltzmann, $T$ in Kelvin)',
        definition:
          'Heat transfer via electromagnetic waves requiring NO material medium (how sunlight heats Earth across vacuum).',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Insulating House Wall Thickness Comparison',
        difficulty: 'Standard',
        problem:
          'A concrete wall ($k = 1.0\\text{ W/(m}\\cdot\\text{K)}$, area $15\\text{ m}^2$, thickness $0.15\\text{ m}$) separates an air-conditioned room ($22^\\circ\\text{C}$) from noon outdoor air ($37^\\circ\\text{C}$). Find the heat leak rate $H$.',
        solutionSteps: [
          'Temperature difference: $\\Delta T = 37 - 22 = 15\\text{ K}$ ($15\\,^\\circ\\text{C}$).',
          'Conduction rate: $H = \\frac{(1.0)(15)(15)}{0.15} = 1,500\\text{ W}$ ($1.5\\text{ kW}$).',
        ],
        finalAnswer: '$H = 1,500\\text{ W}$ entering the room',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Solar Radiation Scaling ($T^4$)',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A black stove plate warms from $300\\text{ K}$ ($27^\\circ\\text{C}$) to $600\\text{ K}$ ($327^\\circ\\text{C}$). By what factor does its radiated thermal power increase?',
        solutionSteps: [
          'Radiation power follows $P \\propto T^4$ where $T$ MUST be absolute Kelvin.',
          'Doubling Kelvin temperature ($600 / 300 = 2$) multiplies radiated power by $2^4 = 16\\times$!',
        ],
        finalAnswer: '$16\\times$ greater radiated power',
      },
    ],
    commonMistakes: [
      'Plugging Celsius temperatures into Stefan-Boltzmann $T^4$ instead of Kelvin ($T_K = T_C + 273.15$).',
      'Saying cold "flows in" when opening a refrigerator—heat energy ALWAYS flows spontaneously from higher temperature to lower temperature.',
    ],
  },
  '3.11': {
    competencyCode: 'STEM_GP12TH-IIg-51',
    learningCompetency:
      'Explain the connection between temperature and average molecular kinetic energy, and convert between Celsius, Fahrenheit, and Kelvin scales.',
    detailedTerms: [
      {
        term: 'Absolute Temperature (Kelvin)',
        symbol: '$T_K$',
        unit: '$\\text{K}$ (SI base unit)',
        formulaLink: '$T_K = T_C + 273.15,\\; K_{\\text{avg}} = \\frac{3}{2}k_B T_K$',
        definition:
          'Thermodynamic scale starting at absolute zero ($0\\text{ K} = -273.15^\\circ\\text{C}$), directly proportional to average translational kinetic energy of molecules.',
      },
      {
        term: 'Temperature Interval vs. Point Reading',
        symbol: '$\\Delta T$',
        unit: '$1\\text{ K} = 1\\,^\\circ\\text{C} = 1.8\\,^\\circ\\text{F}$',
        formulaLink: '$\\Delta T_K = \\Delta T_C$',
        definition:
          'While Kelvin point readings add $273.15$, a temperature CHANGE $\\Delta T$ in Celsius equals the exact same change in Kelvin.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Fever Reading Across Scales',
        difficulty: 'Standard',
        problem:
          'A thermometer reads $38.5^\\circ\\text{C}$. Convert this temperature to Fahrenheit and Kelvin.',
        solutionSteps: [
          'Fahrenheit: $T_F = \\frac{9}{5}(38.5) + 32 = 69.3 + 32 = 101.3^\\circ\\text{F}$.',
          'Kelvin: $T_K = 38.5 + 273.15 = 311.65\\text{ K}$.',
        ],
        finalAnswer: '$101.3^\\circ\\text{F}$ and $311.65\\text{ K}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Equal Reading on Celsius & Fahrenheit',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'At what single temperature do Celsius and Fahrenheit thermometers show the exact same numerical value?',
        solutionSteps: [
          'Set $T_F = T_C = x$: $x = \\frac{9}{5}x + 32$.',
          'Rearrange: $-\\frac{4}{5}x = 32 \\implies x = -40$.',
        ],
        finalAnswer: '$-40^\\circ\\text{C} = -40^\\circ\\text{F}$ ($233.15\\text{ K}$)',
      },
    ],
    commonMistakes: [
      'Adding $273.15$ to a temperature DIFFERENCE $\\Delta T$ inside $Q = mc\\Delta T$ or $H = kA\\Delta T/L$—for $\\Delta T$, $10^\\circ\\text{C} \\to 30^\\circ\\text{C}$ is $\\Delta T = 20\\text{ K}$, NOT $293.15\\text{ K}$!',
    ],
  },
  '3.12': {
    competencyCode: 'STEM_GP12TH-IIh-57',
    learningCompetency:
      'Distinguish internal energy, heat, and work, and solve thermal equilibrium calorimetry mixture problems in isolated systems.',
    detailedTerms: [
      {
        term: 'Heat',
        symbol: '$Q$',
        unit: '$\\text{J}$ ($1\\text{ cal} = 4.184\\text{ J}$)',
        formulaLink: '$\\sum Q_i = 0$ in insulated calorimeter',
        definition:
          'Energy in transit strictly due to a temperature difference between two bodies or systems.',
      },
      {
        term: 'Calorimetry Energy Balance',
        symbol: '$Q_{\\text{gain}} + Q_{\\text{loss}} = 0$',
        unit: '$\\text{J}$',
        formulaLink: '$m_1 c_1 (T_f - T_1) + m_2 c_2 (T_f - T_2) = 0$',
        definition:
          'Accounting identity for isolated thermal mixing: energy lost by hot materials equals energy absorbed by cooler materials.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Mixing Hot & Cold Tap Water',
        difficulty: 'Standard',
        problem:
          'Mix $0.40\\text{ kg}$ of hot water at $80^\\circ\\text{C}$ with $0.60\\text{ kg}$ of cool water at $20^\\circ\\text{C}$ in an insulated flask. Find final equilibrium temperature $T_f$.',
        solutionSteps: [
          'Since both are water, specific heat $c$ cancels: $0.40(T_f - 80) + 0.60(T_f - 20) = 0$.',
          'Expand: $0.40 T_f - 32 + 0.60 T_f - 12 = 0 \\implies 1.00 T_f = 44^\\circ\\text{C}$.',
        ],
        finalAnswer: '$T_f = 44.0^\\circ\\text{C}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Finding Unknown Metal Specific Heat',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A $0.250\\text{ kg}$ metal block heated to $100^\\circ\\text{C}$ is dropped into $0.500\\text{ kg}$ of water ($c_w = 4186\\text{ J/(kg}\\cdot^\\circ\\text{C)}$) at $20.0^\\circ\\text{C}$. Equilibrium reaches $24.0^\\circ\\text{C}$. Find $c_{\\text{metal}}$.',
        solutionSteps: [
          'Water gains: $Q_w = (0.500)(4186)(24.0 - 20.0) = +8,372\\text{ J}$.',
          'Metal loses equal magnitude: $0.250\\,c_m\\,(100 - 24.0) = 8,372 \\implies 19.0\\,c_m = 8,372$.',
          'Solve: $c_m = \\frac{8,372}{19.0} \\approx 441\\text{ J/(kg}\\cdot^\\circ\\text{C)}$ (matches iron/steel!).',
        ],
        finalAnswer: '$c_{\\text{metal}} \\approx 441\\text{ J/(kg}\\cdot^\\circ\\text{C)}$',
      },
    ],
    commonMistakes: [
      'Using $\\Delta T$ signs inconsistently when writing $Q_{\\text{lost}} = Q_{\\text{gained}}$ vs. $Q_{\\text{lost}} + Q_{\\text{gained}} = 0$. Always check $T_{\\text{cold}} < T_f < T_{\\text{hot}}$.',
    ],
  },
  '3.13': {
    competencyCode: 'STEM_GP12TH-IIh-58',
    learningCompetency:
      'Solve multi-stage heat calculations involving sensible heating ($Q = mc\\Delta T$) and latent phase transitions ($Q = \\pm mL$).',
    detailedTerms: [
      {
        term: 'Specific Heat Capacity',
        symbol: '$c$',
        unit: '$\\text{J/(kg}\\cdot^\\circ\\text{C)}$',
        formulaLink: '$Q = m\\,c\\,\\Delta T$',
        definition:
          'Heat needed to raise $1\\text{ kg}$ of a phase by $1^\\circ\\text{C}$; water’s high value ($4186$) moderates coastal Philippine climates.',
      },
      {
        term: 'Latent Heat of Fusion & Vaporization',
        symbol: '$L_f,\\, L_v$',
        unit: '$\\text{J/kg}$',
        formulaLink: '$Q = m L$ (constant $T$ plateau!)',
        definition:
          'Energy absorbed or released per kilogram solely to break or form intermolecular bonds during melting/freezing ($L_f$) or boiling/condensing ($L_v$) at constant temperature.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Steam Burn Severity vs. Boiling Water',
        difficulty: 'Standard',
        problem:
          'Compare the heat released to skin by $10\\text{ g}$ ($0.010\\text{ kg}$) of $100^\\circ\\text{C}$ water cooling to $37^\\circ\\text{C}$ vs. $10\\text{ g}$ of $100^\\circ\\text{C}$ steam condensing first ($L_v = 2.26 \\times 10^6\\text{ J/kg}$, $c_w = 4186$).',
        solutionSteps: [
          'Boiling water cooling alone: $Q_1 = (0.010)(4186)(63) = 2,637\\text{ J}$.',
          'Steam condensation alone: $Q_{\\text{cond}} = (0.010)(2.26 \\times 10^6) = 22,600\\text{ J}$, plus $2,637\\text{ J}$ cooling $= 25,237\\text{ J}$ (nearly $10\\times$ worse!).',
        ],
        finalAnswer: '$2.64\\text{ kJ}$ (water) vs. $25.2\\text{ kJ}$ (steam)',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Ice-to-Water Multi-Stage Heating',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'How much total heat converts $0.50\\text{ kg}$ of ice at $-10^\\circ\\text{C}$ into liquid water at $+20^\\circ\\text{C}$? ($c_{\\text{ice}}=2100$, $L_f=3.34\\times 10^5\\text{ J/kg}$, $c_w=4186$).',
        solutionSteps: [
          'Stage 1 (warm ice $-10\\to 0^\\circ\\text{C}$): $Q_1 = 0.50(2100)(10) = 10,500\\text{ J}$.',
          'Stage 2 (melt ice at $0^\\circ\\text{C}$): $Q_2 = 0.50(3.34\\times 10^5) = 167,000\\text{ J}$.',
          'Stage 3 (warm water $0\\to 20^\\circ\\text{C}$): $Q_3 = 0.50(4186)(20) = 41,860\\text{ J}$.',
          'Total: $Q = 10,500 + 167,000 + 41,860 = 219,360\\text{ J} \\approx 219.4\\text{ kJ}$.',
        ],
        finalAnswer: '$Q \\approx 219.4\\text{ kJ}$',
      },
    ],
    commonMistakes: [
      'Skipping the constant-temperature melting/boiling step ($mL$) or trying to plug $\\Delta T = 0$ into $mc\\Delta T$ during phase change.',
      'Using liquid water’s specific heat ($4186$) while warming solid ice ($2100$).',
    ],
  },
  '3.14': {
    competencyCode: 'STEM_GP12TH-IIg-52',
    learningCompetency:
      'Solve problems involving linear, area, and volumetric thermal expansion in bridges, railways, and liquid thermometers.',
    detailedTerms: [
      {
        term: 'Coefficient of Linear Expansion',
        symbol: '$\\alpha$',
        unit: '$^\\circ\\text{C}^{-1}$ or $\\text{K}^{-1}$',
        formulaLink: '$\\Delta L = \\alpha\\,L_0\\,\\Delta T$',
        definition:
          'Fractional change in length per $1^\\circ\\text{C}$ temperature rise; steel has $\\alpha \\approx 1.2 \\times 10^{-5}\\,^\\circ\\text{C}^{-1}$.',
      },
      {
        term: 'Volumetric Expansion Coefficient',
        symbol: '$\\beta$',
        unit: '$^\\circ\\text{C}^{-1}$',
        formulaLink: '$\\Delta V = \\beta\\,V_0\\,\\Delta T,\\; \\beta \\approx 3\\alpha$ (isotropic solids)',
        definition:
          'Fractional volume change per degree; liquids typically expand far more than solid tanks, causing warm fuel overflow.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Bridge Expansion Joint Gap',
        difficulty: 'Standard',
        problem:
          'A $25\\text{ m}$ steel highway bridge span ($\\alpha = 1.2\\times 10^{-5}\\,^\\circ\\text{C}^{-1}$) heats from $18^\\circ\\text{C}$ dawn to $48^\\circ\\text{C}$ afternoon sun. How much does it elongate?',
        solutionSteps: [
          '$\\Delta T = 48 - 18 = 30^\\circ\\text{C}$.',
          '$\\Delta L = (1.2\\times 10^{-5})(25)(30) = 0.0090\\text{ m} = 9.0\\text{ mm}$.',
        ],
        finalAnswer: '$\\Delta L = 9.0\\text{ mm}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Gasoline Tank Overflow',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A $50.0\\text{ L}$ steel tank ($\\alpha_{\\text{steel}} = 1.2\\times 10^{-5}$) is filled to the brim with cold gasoline ($\\beta_{\\text{gas}} = 9.5\\times 10^{-4}\\,^\\circ\\text{C}^{-1}$) at $15^\\circ\\text{C}$ and warms to $35^\\circ\\text{C}$. How much gasoline spills out?',
        solutionSteps: [
          'Effective steel volume coefficient: $\\beta_{\\text{steel}} = 3\\alpha = 3.6\\times 10^{-5}\\,^\\circ\\text{C}^{-1}$.',
          'Both tank and fuel expand, so spill equals $\\Delta V_{\\text{spill}} = (\\beta_{\\text{gas}} - \\beta_{\\text{steel}})V_0\\Delta T$.',
          '$\\Delta V_{\\text{spill}} = (9.5\\times 10^{-4} - 0.36\\times 10^{-4})(50.0\\text{ L})(20) \\approx 0.914\\text{ L}$.',
        ],
        finalAnswer: '$0.914\\text{ L}$ overflows',
      },
    ],
    commonMistakes: [
      'Thinking a circular hole in a heated metal washer shrinks when heated—every linear dimension including holes expands outward by $\\alpha\\Delta T$!',
      'Using $\\alpha$ instead of $\\beta = 3\\alpha$ for solid container volume expansion.',
    ],
  },
  '3.15': {
    competencyCode: 'STEM_GP12TH-IIg-49',
    learningCompetency:
      'State and explain the Zeroth Law of Thermodynamics as the physical foundation of thermal equilibrium and thermometer calibration.',
    detailedTerms: [
      {
        term: 'Thermal Equilibrium',
        symbol: '$T_A = T_B$',
        unit: '$\\text{K}$ or $^\\circ\\text{C}$',
        formulaLink: 'Zero net heat exchange ($Q_{\\text{net}} = 0$)',
        definition:
          'Macroscopic state reached when two touching systems stop exchanging net thermal energy and settle at identical temperature.',
      },
      {
        term: 'Zeroth Law of Thermodynamics',
        symbol: '$T_A = T_C,\\, T_B = T_C \\implies T_A = T_B$',
        unit: 'Transitivity of $T$',
        formulaLink: 'Defines temperature & makes thermometers valid',
        definition:
          'If system A and system B are independently in thermal equilibrium with reference thermometer C, they are in thermal equilibrium with each other.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Clinical Thermometer Wait Time',
        difficulty: 'Standard',
        problem:
          'Why must a glass fever thermometer stay under a patient’s tongue for ~60 seconds before reading, and why do a metal spoon and wooden table in the same $25^\\circ\\text{C}$ kitchen feel different even though they have the same temperature?',
        solutionSteps: [
          'The thermometer needs time to reach thermal equilibrium ($T_{\\text{bulb}} = T_{\\text{patient}}$) so the Zeroth Law applies.',
          'Both the metal spoon and wood table are at $25^\\circ\\text{C}$, but metal conducts heat away from your warmer $37^\\circ\\text{C}$ hand much faster, tricking skin thermoreceptors.',
        ],
        finalAnswer: 'Requires $T_{\\text{therm}}=T_{\\text{body}}$; metal feels colder due to high thermal conductivity $k$, not lower temperature',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Linear Thermistor Calibration',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'An uncalibrated thermometer reads $12\\text{ cm}$ column height in melting ice ($0^\\circ\\text{C}$) and $32\\text{ cm}$ in boiling water ($100^\\circ\\text{C}$). What temperature corresponds to $21\\text{ cm}$?',
        solutionSteps: [
          'Span for $100^\\circ\\text{C}$ is $32 - 12 = 20\\text{ cm}$ ($0.20\\text{ cm}/^\\circ\\text{C}$).',
          'Compute $T = \\frac{21 - 12}{20} \\times 100^\\circ\\text{C} = \\frac{9}{20} \\times 100 = 45.0^\\circ\\text{C}$.',
        ],
        finalAnswer: '$T = 45.0^\\circ\\text{C}$',
      },
    ],
    commonMistakes: [
      'Equating "feeling colder" with "being at a lower temperature"—high thermal conductivity $k$ changes heat-loss rate, not equilibrium temperature.',
    ],
  },
  '3.16': {
    competencyCode: 'STEM_GP12TD-IIi-62',
    learningCompetency:
      'Apply the First Law of Thermodynamics ($\\Delta U = Q - W$) with consistent sign conventions for heat, work, and internal energy.',
    detailedTerms: [
      {
        term: 'Internal Energy',
        symbol: '$U$',
        unit: '$\\text{J}$',
        formulaLink: '$U = \\frac{3}{2} n R T$ (monatomic ideal gas)',
        definition:
          'State function equal to total microscopic kinetic and potential energy of molecules; depends ONLY on temperature $T$ for an ideal gas.',
      },
      {
        term: 'First Law Sign Convention (Physics)',
        symbol: '$\\Delta U = Q - W$',
        unit: '$\\text{J}$',
        formulaLink: '$Q>0$ heat added IN; $W>0$ work done BY gas ($\\Delta V > 0$)',
        definition:
          'Energy conservation statement: heat added minus work expanded by the gas equals the rise in internal energy.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Gas Compression With Cooling',
        difficulty: 'Standard',
        problem:
          'A gas releases $300\\text{ J}$ of heat to surroundings while an external piston compresses it by doing $500\\text{ J}$ of work ON the gas. Find $\\Delta U$.',
        solutionSteps: [
          'Assign signs: heat lost means $Q = -300\\text{ J}$; work done ON gas means work BY gas is $W = -500\\text{ J}$.',
          'Compute $\\Delta U = Q - W = (-300) - (-500) = +200\\text{ J}$ (temperature rises!).',
        ],
        finalAnswer: '$\\Delta U = +200\\text{ J}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Closed $P$-$V$ Rectangular Cycle Work',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'An ideal gas executes a clockwise rectangular cycle on a $P$-$V$ diagram between pressures $200\\text{ kPa}$ and $500\\text{ kPa}$, and volumes $0.010\\text{ m}^3$ and $0.040\\text{ m}^3$. Find net work $W_{\\text{net}}$ per cycle and net heat $Q_{\\text{net}}$.',
        solutionSteps: [
          'Net work per clockwise cycle equals enclosed area: $W_{\\text{net}} = \\Delta P \\cdot \\Delta V = (300 \\times 10^3\\text{ Pa})(0.030\\text{ m}^3) = +9,000\\text{ J}$.',
          'Because a complete cycle returns to initial $(P,V,T)$, $\\Delta U_{\\text{cycle}} = 0$, so $Q_{\\text{net}} = W_{\\text{net}} = +9,000\\text{ J}$.',
        ],
        finalAnswer: '$W_{\\text{net}} = Q_{\\text{net}} = +9,000\\text{ J}$',
      },
    ],
    commonMistakes: [
      'Mixing Chemistry’s $\\Delta U = Q + W_{\\text{on}}$ with Physics’ $\\Delta U = Q - W_{\\text{by}}$ without keeping track of who does the work.',
      'Forgetting that $\\Delta U = 0$ over any full closed cycle OR any isothermal ideal-gas process.',
    ],
  },
  '3.17': {
    competencyCode: 'STEM_GP12TD-IIi-66',
    learningCompetency:
      'Explain the Second Law of Thermodynamics, entropy change ($\\Delta S = Q_{\\text{rev}}/T$), and irreversibility of natural processes.',
    detailedTerms: [
      {
        term: 'Entropy',
        symbol: '$S$',
        unit: '$\\text{J/K}$',
        formulaLink: '$\\Delta S = \\frac{Q_{\\text{rev}}}{T}$ (Kelvin $T$)',
        definition:
          'State measure of microscopic energy dispersal/disorder; increases when heat spreads into cooler regions or ice melts.',
      },
      {
        term: 'Second Law of Thermodynamics',
        symbol: '$\\Delta S_{\\text{universe}} \\ge 0$',
        unit: '$\\text{J/K}$',
        formulaLink: 'Natural processes always flow toward higher total entropy',
        definition:
          'Heat never flows spontaneously from cold to hot, and no cyclic heat engine can convert 100% of absorbed heat into mechanical work.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Entropy of Melting Ice at $0^\\circ\\text{C}$',
        difficulty: 'Standard',
        problem:
          'A $0.20\\text{ kg}$ block of ice at $0^\\circ\\text{C}$ ($273.15\\text{ K}$) melts completely ($L_f = 3.34 \\times 10^5\\text{ J/kg}$). Compute the entropy change $\\Delta S$ of the ice.',
        solutionSteps: [
          'Heat absorbed at constant melting temperature: $Q = m L_f = 0.20(3.34\\times 10^5) = +66,800\\text{ J}$.',
          '$\\Delta S = \\frac{66,800\\text{ J}}{273.15\\text{ K}} \\approx +244.6\\text{ J/K}$.',
        ],
        finalAnswer: '$\\Delta S \\approx +245\\text{ J/K}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Net Universe Entropy During Heat Conduction',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'During afternoon sunlight, $6,000\\text{ J}$ of heat flows steadily from a hot roof ($400\\text{ K}$) into a cooler attic ($300\\text{ K}$). Compute $\\Delta S_{\\text{roof}}, \\Delta S_{\\text{attic}},$ and $\\Delta S_{\\text{universe}}$.',
        solutionSteps: [
          'Hot reservoir loses heat: $\\Delta S_{\\text{roof}} = \\frac{-6000}{400} = -15.0\\text{ J/K}$.',
          'Cool reservoir gains heat: $\\Delta S_{\\text{attic}} = \\frac{+6000}{300} = +20.0\\text{ J/K}$.',
          'Total universe entropy change: $-15.0 + 20.0 = +5.0\\text{ J/K} > 0$ (strictly irreversible!).',
        ],
        finalAnswer: '$\\Delta S_{\\text{universe}} = +5.0\\text{ J/K} > 0$',
      },
    ],
    commonMistakes: [
      'Believing a freezer violates the Second Law by lowering water’s entropy—compressor waste heat discharged into the room increases total universe entropy more than the ice loses.',
    ],
  },
  '3.18': {
    competencyCode: 'STEM_GP12TD-IIi-64',
    learningCompetency:
      'Analyze isobaric, isochoric, isothermal, and adiabatic ideal-gas processes on $P$-$V$ diagrams and calculate work, heat, and $\\Delta U$.',
    detailedTerms: [
      {
        term: 'Isobaric & Isochoric Processes',
        symbol: '$P=\\text{const}$ / $V=\\text{const}$',
        unit: '$\\text{J}$',
        formulaLink: 'Isobaric: $W = P\\Delta V$; Isochoric: $W = 0 \\implies \\Delta U = Q$',
        definition:
          'Constant-pressure horizontal $P$-$V$ line performs rectangular work $P\\Delta V$, while rigid-tank constant-volume vertical lines perform zero work.',
      },
      {
        term: 'Isothermal vs. Adiabatic Processes',
        symbol: '$T=\\text{const}$ vs. $Q=0$',
        unit: '$\\text{J}$',
        formulaLink: 'Isothermal: $\\Delta U = 0,\\; Q = W$; Adiabatic: $Q = 0,\\; \\Delta U = -W$',
        definition:
          'Slow isothermal compression dumps heat to keep $T$ constant; rapid insulated adiabatic expansion cools the gas down ($\\Delta U < 0$).',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Isobaric Cylinder Expansion',
        difficulty: 'Standard',
        problem:
          'Gas in a piston expands at constant pressure $P = 1.5 \\times 10^5\\text{ Pa}$ from $0.020\\text{ m}^3$ to $0.050\\text{ m}^3$ while absorbing $10.0\\text{ kJ}$ of heat. Find work $W$ and $\\Delta U$.',
        solutionSteps: [
          'Isobaric work: $W = P\\Delta V = (1.5\\times 10^5)(0.050 - 0.020) = +4,500\\text{ J}$.',
          'First Law: $\\Delta U = Q - W = 10,000 - 4,500 = +5,500\\text{ J}$.',
        ],
        finalAnswer: '$W = +4,500\\text{ J}$, $\\Delta U = +5,500\\text{ J}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Rapid Adiabatic Cloud Formation',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'When warm humid air rises rapidly up Mount Apo without exchanging heat ($Q = 0$), it expands doing $+1,800\\text{ J}$ of work against thinner surrounding air. Find $\\Delta U$ and explain why clouds condense.',
        solutionSteps: [
          'Adiabatic condition ($Q = 0$): $\\Delta U = 0 - (+1,800\\text{ J}) = -1,800\\text{ J}$.',
          'Internal energy drop means air temperature drops steeply to the dew point, condensing water vapor into mountain clouds!',
        ],
        finalAnswer: '$\\Delta U = -1,800\\text{ J}$; adiabatic cooling triggers condensation',
      },
    ],
    commonMistakes: [
      'Mixing up isothermal ($\\Delta T = 0, \\Delta U = 0$) with adiabatic ($Q = 0, \\Delta T \\ne 0$).',
    ],
  },
  '3.19': {
    competencyCode: 'STEM_GP12TD-IIi-65',
    learningCompetency:
      'Calculate thermal efficiency and Carnot maximum efficiency of cyclic heat engines.',
    detailedTerms: [
      {
        term: 'Actual Thermal Efficiency',
        symbol: '$e$',
        unit: 'Decimal or $\\%$',
        formulaLink: '$e = \\frac{W_{\\text{net}}}{Q_H} = 1 - \\frac{Q_C}{Q_H}$',
        definition:
          'Fraction of high-temperature input heat converted into useful shaft work each cycle.',
      },
      {
        term: 'Carnot Maximum Efficiency',
        symbol: '$e_{\\text{Carnot}}$',
        unit: 'Decimal or $\\%$',
        formulaLink: '$e_{\\text{Carnot}} = 1 - \\frac{T_C}{T_H}$ ($T$ in Kelvin!)',
        definition:
          'Theoretical upper limit set by the Second Law between absolute reservoir temperatures $T_H$ and $T_C$.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Waste Heat Rejection',
        difficulty: 'Standard',
        problem:
          'A geothermal power plant absorbs $Q_H = 800\\text{ MJ}$ per cycle and outputs $W_{\\text{net}} = 240\\text{ MJ}$ of work. Find its thermal efficiency and heat rejected $Q_C$.',
        solutionSteps: [
          'Efficiency: $e = \\frac{240}{800} = 0.30 = 30\\%$.',
          'Rejected heat: $Q_C = Q_H - W_{\\text{net}} = 800 - 240 = 560\\text{ MJ}$.',
        ],
        finalAnswer: '$e = 30\\%$, $Q_C = 560\\text{ MJ}$',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Feasibility Audit Using Carnot Limit',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'An inventor claims an engine running between steam at $227^\\circ\\text{C}$ and river water at $27^\\circ\\text{C}$ achieves $48\\%$ efficiency. Use Carnot’s theorem to evaluate the claim.',
        solutionSteps: [
          'Convert to Kelvin: $T_H = 227 + 273 = 500\\text{ K}$, $T_C = 27 + 273 = 300\\text{ K}$.',
          'Carnot limit: $e_{\\max} = 1 - \\frac{300}{500} = 0.40 = 40\\%$.',
          'Because $48\\% > 40\\%$, the claim violates the Second Law and is impossible.',
        ],
        finalAnswer: 'Impossible: Carnot maximum limit is only $40\\%$',
      },
    ],
    commonMistakes: [
      'Forgetting to convert $T_C$ and $T_H$ to Kelvin in $1 - T_C/T_H$ (a $27^\\circ\\text{C}/227^\\circ\\text{C}$ Celsius ratio falsely gives $88\\%$!).',
    ],
  },
  '3.20': {
    competencyCode: 'STEM_GP12TD-IIi-67',
    learningCompetency:
      'Analyze real-world engine losses (friction, finite heat transfer, throttling, and material thermal limits) keeping $e_{\\text{real}} < e_{\\text{Carnot}}$.',
    detailedTerms: [
      {
        term: 'Irreversibility Losses',
        symbol: '$W_{\\text{friction}},\\, Q_{\\text{leak}}$',
        unit: '$\\text{J}$ or $\\%$',
        formulaLink: '$e_{\\text{real}} < e_{\\text{ideal}} \\le e_{\\text{Carnot}}$',
        definition:
          'Mechanical friction, gas turbulence, unrecovered exhaust heat, and finite-time heat conduction that reduce actual engine efficiency below Carnot theory.',
      },
      {
        term: 'Metallurgical Temperature Ceiling',
        symbol: '$T_{H,\\max}$',
        unit: '$\\text{K}$',
        formulaLink: 'Limits $e_{\\text{Carnot}} = 1 - T_C/T_H$',
        definition:
          'Maximum safe operating temperature turbine blades or pistons can endure without creep or melting.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Second-Law Fraction of Carnot',
        difficulty: 'Standard',
        problem:
          'A car engine burns fuel at $T_H = 900\\text{ K}$ with $300\\text{ K}$ ambient exhaust, yet delivers only $28\\%$ real efficiency. Find Carnot max efficiency and what percent of the Carnot ideal it achieves.',
        solutionSteps: [
          'Carnot efficiency: $e_C = 1 - \\frac{300}{900} = 66.7\\%$.',
          'Fraction achieved: $\\frac{28\\%}{66.7\\%} = 42\\%$ of the theoretical Carnot limit (friction, cooling water, and rapid exhaust account for the gap).',
        ],
        finalAnswer: '$e_{\\text{Carnot}} = 66.7\\%$; real engine achieves $42\\%$ of Carnot limit',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Cooling Water Warming Penalty',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A coastal steam plant with $T_H = 600\\text{ K}$ cools condensers with seawater at $25^\\circ\\text{C}$ ($298\\text{ K}$), dropping efficiency when dry-season river intake warms to $35^\\circ\\text{C}$ ($308\\text{ K}$). Compute the drop in Carnot ceiling.',
        solutionSteps: [
          'Normal limit: $e_1 = 1 - \\frac{298}{600} = 50.33\\%$.',
          'Hot-season limit: $e_2 = 1 - \\frac{308}{600} = 48.67\\%$.',
          'Drop: $1.67$ percentage points lower theoretical maximum.',
        ],
        finalAnswer: 'Carnot ceiling drops from $50.3\\%$ to $48.7\\%$',
      },
    ],
    commonMistakes: [
      'Believing better lubrication alone can push a heat engine to $100\\%$ efficiency—even zero-friction Carnot cycles must dump $Q_C$ to satisfy entropy conservation.',
    ],
  },
  '3.21': {
    competencyCode: 'STEM_GP12TD-IIi-68',
    learningCompetency:
      'Analyze refrigerators, air conditioners, and heat pumps using energy conservation ($Q_H = Q_C + W$) and Coefficient of Performance (COP).',
    detailedTerms: [
      {
        term: 'Coefficient of Performance (Cooling)',
        symbol: '$\\text{COP}_{\\text{ref}}$',
        unit: 'Dimensionless ($\\ge 1$)',
        formulaLink: '$\\text{COP}_{\\text{ref}} = \\frac{Q_C}{W},\\; \\text{COP}_{\\max} = \\frac{T_C}{T_H - T_C}$',
        definition:
          'Ratio of heat removed from the cold interior ($Q_C$) to electrical compressor work ($W$); can exceed $1.0$ because energy is pumped rather than created.',
      },
      {
        term: 'Heat Rejected to Room',
        symbol: '$Q_H$',
        unit: '$\\text{J}$',
        formulaLink: '$Q_H = Q_C + W$',
        definition:
          'Total heat exhausted out the back coils equals cold heat removed PLUS compressor electrical input.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Philippine Split-Type Aircon Heat Rejection',
        difficulty: 'Standard',
        problem:
          'An inverter air conditioner has $\\text{COP} = 3.5$ and removes $Q_C = 10,500\\text{ J/s}$ ($10.5\\text{ kW}$) of heat from a classroom. Find electrical compressor power $W/t$ and total heat blown outdoors $Q_H/t$.',
        solutionSteps: [
          'Compressor input: $P_W = \\frac{Q_C/t}{\\text{COP}} = \\frac{10.5\\text{ kW}}{3.5} = 3.0\\text{ kW}$.',
          'Outdoor heat exhaust: $Q_H/t = 10.5 + 3.0 = 13.5\\text{ kW}$.',
        ],
        finalAnswer: 'Compressor draws $3.0\\text{ kW}$; rejects $13.5\\text{ kW}$ outdoors',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Leaving the Fridge Door Open',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'A student leaves a refrigerator door wide open inside a closed, insulated $27^\\circ\\text{C}$ kitchen to "cool the room." Given $Q_H = Q_C + W$, will the kitchen become cooler, stay the same, or get hotter?',
        solutionSteps: [
          'Both the cold coils ($-Q_C$) and warm rear condenser ($+Q_H$) sit inside the same room.',
          'Net heat added to the kitchen per cycle is $+Q_H - Q_C = +W > 0$ from electrical wall power!',
          'Therefore the kitchen steadily gets HOTTER.',
        ],
        finalAnswer: 'The kitchen gets hotter by compressor energy $+W$',
      },
    ],
    commonMistakes: [
      'Confusing engine efficiency ($e = W/Q_H < 1$) with cooling COP ($\\text{COP} = Q_C/W$, typically $2\\text{--}5$).',
    ],
  },
  '3.22': {
    competencyCode: 'STEM_GP12TD-IIi-69',
    learningCompetency:
      'Evaluate Philippine sustainable energy systems (geothermal, solar thermal, cogeneration, and heat pumps) through the First and Second Laws of Thermodynamics.',
    detailedTerms: [
      {
        term: 'Cogeneration (CHP)',
        symbol: '$\\eta_{\\text{cogen}}$',
        unit: '$\\%$',
        formulaLink: '$\\eta_{\\text{cogen}} = \\frac{W_{\\text{elec}} + Q_{\\text{useful}}}{Q_{\\text{in}}}$',
        definition:
          'Combined Heat and Power plants recapture low-grade turbine exhaust steam for industrial drying/heating instead of wasting it, lifting total utilization above $75\\%$.',
      },
      {
        term: 'Philippine Geothermal Baseloop',
        symbol: '$T_H \\approx 550\\text{ K}$',
        unit: '$\\text{MW}$',
        formulaLink: 'High-enthalpy volcanic steam drives Rankine turbines',
        definition:
          'Renewable thermodynamic power plants (e.g., MakBan, Tiwi, Tongonan) turning deep crustal heat into clean electricity.',
      },
    ],
    additionalExamples: [
      {
        title: 'Example 2 · Cogeneration Rice-Mill Utilization',
        difficulty: 'Standard',
        problem:
          'A biomass rice-husk boiler supplies $Q_{\\text{in}} = 100\\text{ MJ}$ of heat, generating $25\\text{ MJ}$ of electricity plus $50\\text{ MJ}$ of warm exhaust captured for grain drying. Compare electricity-only vs. cogeneration efficiency.',
        solutionSteps: [
          'Electricity-only efficiency: $25 / 100 = 25\\%$.',
          'Cogeneration utilization: $\\eta_{\\text{cogen}} = \\frac{25 + 50}{100} = 75\\%$.',
        ],
        finalAnswer: '$25\\%$ electricity-only vs. $75\\%$ cogeneration utilization',
      },
      {
        title: 'Example 3 · DepEd Exam Challenge: Heat Pump vs. Electric Resistance Heater',
        difficulty: 'DepEd Exam Challenge',
        problem:
          'To deliver $Q_H = 12\\text{ kJ}$ of heating to a Baguio greenhouse, compare electrical energy purchased by a pure resistance heater vs. a heat pump with cooling $\\text{COP}_{\\text{ref}} = 3.0$ ($\\text{COP}_{\\text{HP}} = \\text{COP}_{\\text{ref}} + 1 = 4.0$).',
        solutionSteps: [
          'Resistance heater converts $1\\text{ J}$ electricity $\\to 1\\text{ J}$ heat: requires $12.0\\text{ kJ}$ electrical energy.',
          'Heat pump: $W = \\frac{Q_H}{\\text{COP}_{\\text{HP}}} = \\frac{12.0\\text{ kJ}}{4.0} = 3.0\\text{ kJ}$ electrical energy (pulls $9.0\\text{ kJ}$ free heat from outdoors!).',
        ],
        finalAnswer: '$12.0\\text{ kJ}$ (heater) vs. $3.0\\text{ kJ}$ (heat pump — $4\\times$ less electricity)',
      },
    ],
    commonMistakes: [
      'Assuming cogeneration violates the Carnot limit—Carnot only limits the work fraction $W/Q_{\\text{in}}$; using waste heat $Q_{\\text{useful}}$ does not violate the Second Law.',
    ],
  },
};
