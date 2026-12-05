import type { FlashcardItem, PhysicsCourse, QuizQuestion } from '../types';

export interface SeedMaterialTemplate {
  title: string;
  course: PhysicsCourse;
  extractedText: string;
}

export interface SampleReviewerStudySetTemplate {
  title: string;
  course: PhysicsCourse;
  reviewerSummary: string;
  flashcards: Array<Pick<FlashcardItem, 'front' | 'back'>>;
  quizQuestions: Array<Omit<QuizQuestion, 'id'>>;
}

export const SEED_PHYSICS_MATERIALS: SeedMaterialTemplate[] = [
  {
    title: 'Physics II — Summative Test #1 Reviewer (Gravitation & Fluids)',
    course: 'Physics 2',
    extractedText: `## L1: Newton's Law of Universal Gravitation

### Gravity
- **Gravity** is an attractive interaction between objects that have **mass**.
- **Every object with mass** exerts gravitational attraction on every other object with mass.
- Gravity is always **attractive**; it pulls objects toward one another across any two masses, not only between Earth and an object.
- For ordinary objects, gravitational attraction is tiny and difficult to notice, whereas for massive bodies such as planets, moons, and stars, gravitational interactions dominate orbital motion.

### Gravity is an Interaction
- If both objects have **mass**, they attract each other gravitationally with equal magnitude and opposite direction (Newton's Third Law).

### Newton Discovered Gravity
- **Sir Isaac Newton** realized that the **same force** pulling an apple toward Earth is the force keeping the Moon in orbit around Earth.

### Law of Universal Gravitation
- Every particle attracts every other particle in the universe with a force **directly proportional** to the product of their **masses** and **inversely proportional** to the **square of the distance** between their centers.
- Formula:
$$F_g = G\\frac{m_1 m_2}{r^2}$$
- Where:
• $F_g$ = Gravitational Force ($\\text{N}$ or $\\text{kg}\\cdot\\text{m/s}^2$)
• $G = 6.67 \\times 10^{-11}\\text{ N}\\cdot\\text{m}^2/\\text{kg}^2$ (Universal Gravitational Constant)
• $m_1, m_2$ = masses of the two objects ($\\text{kg}$)
• $r$ = center-to-center separation distance ($\\text{m}$)

## L2: Universal Gravitation in Planets and Satellites

### Key Idea
- Newton's Law of Universal Gravitation predicts how **satellites and celestial bodies move under gravity**. Combining **gravity** (centripetal pull) with **tangential velocity** determines closed elliptical or circular orbits.

### Gravitational Force: Between a Planet and Its Satellite
- Directly proportional to both masses ($M$ and $m$); inversely proportional to $r^2$.
- Formula:
$$F_g = G\\frac{Mm}{r^2}$$
- Where:
• $G = 6.67 \\times 10^{-11}\\text{ N}\\cdot\\text{m}^2/\\text{kg}^2$
• $M, m$ = masses of planet and satellite ($\\text{kg}$)
• $r$ = orbital radius from planet center ($\\text{m}$)

### Gravitational Acceleration
- Gravitational acceleration $g$ depends on the **planet's mass** and **distance from the planet's center** (independent of the falling object's mass).
- Formula:
$$g = \\frac{GM}{r^2}$$
- Where:
• $g$ = gravitational acceleration ($\\text{m/s}^2$)
• $M$ = mass of planet ($\\text{kg}$)
• $r$ = distance from planet center ($\\text{m}$)

### Mass vs Weight
a. **Mass ($m$):** Amount of matter in an object. Measured in **kilograms ($\\text{kg}$)**. **Scalar** quantity; **does not change** when moving to another planet.
b. **Weight ($F_g$ or $W$):** Gravitational force acting on an object. Measured in **Newtons ($\\text{N}$)**. **Vector** directed toward the center of the attracting body; **changes** depending on local gravity $g$.
- Relationship Formula:
$$W = mg$$

| Planet | Gravitational Acceleration $g$ ($\\text{m/s}^2$) | Mass ($\\text{kg}$) | Weight ($\\text{N}$) |
| --- | --- | --- | --- |
| Earth | $9.8\\text{ m/s}^2$ | $10\\text{ kg}$ | $98\\text{ N}$ |
| Moon | $1.62\\text{ m/s}^2$ | $10\\text{ kg}$ | $16.2\\text{ N}$ |
| Mars | $3.71\\text{ m/s}^2$ | $10\\text{ kg}$ | $37.1\\text{ N}$ |

## L3: Gravitational Potential Energy
- **Gravitational Potential Energy ($U$)** is the energy stored in an **object–Earth system** due to its position in a gravitational field.
- The **higher** an object is lifted, the **more energy** is stored relative to the reference level.
- Formula (near Earth's surface, constant $g$):
$$U = mgh$$
- Where:
• $U$ = Gravitational Potential Energy ($\\text{J}$)
• $m$ = mass ($\\text{kg}$), $g = 9.81\\text{ m/s}^2$, $h$ = vertical height above reference level ($\\text{m}$)
- **Reference level:** Chosen position defined as zero height ($h = 0$).
- NOTE: Changing the reference level changes the numerical value of $U$, but does **not** change $\\Delta U$ or the physical motion.

## L4: Gravitational Potential Energy of Planets and Satellites
- As an object moves **farther** from Earth ($r$ increases), $U$ **increases toward zero** (less negative) while Earth's gravitational field becomes **weaker**.
- Formula:
$$U = -\\frac{GMm}{r}$$
- Where:
• $U$ = Gravitational Potential Energy ($\\text{J}$)
• $M$ = mass of planet ($\\text{kg}$), $m$ = mass of satellite ($\\text{kg}$)
• $r$ = distance from the **center** of Earth ($\\text{m}$)

### Distance From Earth Center
- Formula:
$$r = R_E + h$$
- Where:
• $R_E$ = Earth's radius ($\\approx 6.37 \\times 10^6\\text{ m}$)
• $h$ = satellite's altitude above Earth's surface ($\\text{m}$)
• NOTE: Altitude $h$ starts from the surface; $r$ always starts from the center.

## L5: Fluid Mechanics

### Mechanics & Fluid Mechanics
- **Mechanics** deals with stationary and moving bodies under forces (**Statics**: bodies at rest; **Dynamics**: bodies in motion).
- **Fluid Mechanics** studies fluids at rest (**Fluid Statics**) or in motion (**Fluid Dynamics**), where fluids deform continuously under **shear stress** (applied tangential force).
→ **Liquids:** Flow, take container shape, have **definite volume**, low compressibility.
→ **Gases:** Flow, take container shape, **do not** have definite volume, high compressibility.

| Property | Liquid | Gas |
| --- | --- | --- |
| Definition | Particles are relatively close | Particles are relatively far apart |
| Shape | Takes container's shape | Takes container's shape |
| Volume | Nearly fixed (definite) | Expands to fill container |
| Compressibility | Low | High |
| Examples | Water, oil | Air, oxygen |

### Properties of Fluids — Density
- **Density ($\\rho$)** is the amount of mass per unit volume of a substance (**directly proportional** to mass, **inversely proportional** to volume).
- Formula:
$$\\rho = \\frac{m}{V}$$
- Where:
• $\\rho$ = density ($\\text{kg/m}^3$), $m$ = mass ($\\text{kg}$), $V$ = volume ($\\text{m}^3$)

### Real-Life Application of Density
- **Floating & Sinking:** Ships and ice ($917\\text{ kg/m}^3$) float because their average density is lower than liquid water ($1000\\text{ kg/m}^3$).
- **Hot Air Balloons:** Heated air expands and becomes less dense than cooler surrounding air.
- **Submarines:** Flood or pump ballast tanks to adjust overall density and control depth.
- **Hydrometers:** Directly measure fluid density in batteries and solutions.

### Viscosity & Factors Affecting Viscosity
- **Viscosity ($\\eta$)** measures a fluid's **resistance to flow** (internal friction between adjacent fluid layers).
- Formula:
$$\\eta = \\frac{Fd}{Av}$$
- Where:
• $\\eta$ = dynamic viscosity ($\\text{Pa}\\cdot\\text{s}$), $F$ = applied tangential force ($\\text{N}$)
• $d$ = separation between plates ($\\text{m}$), $A$ = contact area ($\\text{m}^2$), $v$ = relative speed ($\\text{m/s}$)
1. **Temperature:** For liquids, viscosity **decreases** as temperature increases.
2. **Intermolecular Forces:** Stronger intermolecular attractions cause higher viscosity (e.g., **Water:** low · **Oil:** medium · **Honey:** high).

### Surface Tension
- **Surface tension ($\\gamma$)** is the cohesive force along a liquid surface that makes it behave like a stretched elastic membrane.
- Formula:
$$\\gamma = \\frac{F}{L}$$
- Where:
• $\\gamma$ = surface tension ($\\text{N/m}$), $F$ = surface force ($\\text{N}$), $L$ = contact line length ($\\text{m}$)

### Compressibility & Real-Life Examples
- **Compressibility ($\\kappa$)** measures how much a fluid's volume decreases when pressure increases.
- Formula:
$$\\kappa = -\\frac{1}{V_0}\\frac{\\Delta V}{\\Delta P}$$
- Where:
• $\\kappa$ = compressibility ($\\text{Pa}^{-1}$), $V_0$ = initial volume ($\\text{m}^3$), $\\Delta V$ = volume change ($\\text{m}^3$), $\\Delta P$ = pressure change ($\\text{Pa}$)
- NOTE: The negative sign indicates volume **decreases** as pressure **increases**.
- **Hydraulic Systems:** Jacks, car brakes, and excavators rely on hydraulic oil having tiny compressibility to transmit force efficiently.

### Pressure (Solids vs Fluids)
- **Pressure ($P$)** is perpendicular force per unit area.
- **Solids / General Form:**
$$P = \\frac{F}{A}$$
- **Hydrostatic Pressure in Fluids at Depth $h$:**
$$P = \\rho g h$$
- Where:
• $P$ = pressure ($\\text{Pa} = \\text{N/m}^2$), $F$ = perpendicular force ($\\text{N}$), $A$ = area ($\\text{m}^2$)
• $\\rho$ = fluid density ($\\text{kg/m}^3$), $g = 9.8\\text{ m/s}^2$, $h$ = depth below surface ($\\text{m}$)

### All Properties of Fluid Summary Table
| Property | Equation | Physical Quantities | Standard SI Unit |
| --- | --- | --- | --- |
| Density | $\\rho = \\frac{m}{V}$ | mass $m$, volume $V$ | $\\text{kg/m}^3$ |
| Dynamic Viscosity | $\\eta = \\frac{Fd}{Av}$ | force $F$, gap $d$, area $A$, speed $v$ | $\\text{Pa}\\cdot\\text{s} = \\text{kg}/(\\text{m}\\cdot\\text{s})$ |
| Surface Tension | $\\gamma = \\frac{F}{L}$ | force $F$, line length $L$ | $\\text{N/m} = \\text{kg/s}^2$ |
| Compressibility | $\\kappa = -\\frac{1}{V_0}\\frac{\\Delta V}{\\Delta P}$ | volume $V_0, \\Delta V$, pressure $\\Delta P$ | $\\text{Pa}^{-1} = \\text{m}\\cdot\\text{s}^2/\\text{kg}$ |
| Pressure | $P = \\frac{F}{A}$ / $\\rho gh$ | force $F$, area $A$, depth $h$ | $\\text{Pa} = \\text{N/m}^2$ |

## ALL FORMULAS

Law of Universal Gravitation
$$F_g = G\\frac{m_1 m_2}{r^2}$$

Gravitational Acceleration
$$g = \\frac{GM}{r^2}$$

Weight
$$W = mg$$

Distance From Earth Center
$$r = R_E + h$$

Gravitational Potential Energy (Near Earth)
$$U = mgh$$

Gravitational Potential Energy (Planets/Satellites)
$$U = -\\frac{GMm}{r}$$

Density
$$\\rho = \\frac{m}{V}$$

Dynamic Viscosity
$$\\eta = \\frac{Fd}{Av}$$

Surface Tension
$$\\gamma = \\frac{F}{L}$$

Compressibility
$$\\kappa = -\\frac{1}{V_0}\\frac{\\Delta V}{\\Delta P}$$

Pressure (General / Solids)
$$P = \\frac{F}{A}$$

Hydrostatic Pressure (Fluids)
$$P = \\rho g h$$`,
  },
  {
    title: 'Physics I — Summative Test #1 Reviewer (Kinematics, Projectiles & Newton’s Laws)',
    course: 'Physics 1',
    extractedText: `## L1: Uniformly Accelerated Motion (1D Kinematics)

### Motion Quantities
- **Displacement ($\\Delta x$):** Straight-line change in position with direction (**vector**, $\\text{m}$), unlike total path **distance** (**scalar**).
- **Acceleration ($a$):** Rate of change of velocity over time. Near Earth's surface during free fall, $g = 9.8\\text{ m/s}^2$ downward regardless of mass.
- **Velocity-Time Relation:**
$$v_f = v_i + at$$
- **Displacement-Time Relation:**
$$\\Delta x = v_i t + \\frac{1}{2}at^2$$
- **Time-Independent Kinematic Equation:**
$$v_f^2 = v_i^2 + 2a\\Delta x$$
- Where:
• $v_i, v_f$ = initial and final velocity ($\\text{m/s}$)
• $a$ = constant acceleration ($\\text{m/s}^2$), $t$ = elapsed time ($\\text{s}$), $\\Delta x$ = displacement ($\\text{m}$)

## L2: Projectile Motion (2D Kinematics)

### Independence of Axes
- Horizontal motion has **zero acceleration** ($a_x = 0$), so horizontal velocity stays constant.
- Vertical motion experiences **constant downward gravity** ($a_y = -g = -9.8\\text{ m/s}^2$).
- At the **maximum height**, vertical velocity is zero ($v_y = 0$), while horizontal velocity remains $v_x = v_0\\cos\\theta$.
- **Horizontal & Vertical Components:**
$$v_{0x} = v_0\\cos\\theta, \\qquad v_{0y} = v_0\\sin\\theta$$
- **Level-Ground Horizontal Range:**
$$R = \\frac{v_0^2\\sin(2\\theta)}{g}$$
- NOTE: On level ground without air resistance, maximum range occurs at launch angle $\\theta = 45^\\circ$.

## L3: Newton's Laws of Motion & Inclined Planes

### Newton's Three Laws
1. **First Law (Inertia):** An object remains at rest or in uniform straight-line motion unless acted upon by a nonzero net external force.
2. **Second Law (Acceleration):** Net force equals mass times acceleration ($1\\text{ N} = 1\\text{ kg}\\cdot\\text{m/s}^2$).
3. **Third Law (Action–Reaction):** Interaction forces act on two different objects with equal magnitude and opposite direction.
- **Second Law Formula:**
$$F_{\\text{net}} = ma$$
- **Kinetic Friction & Incline Forces:**
$$f_k = \\mu_k N, \\qquad N = mg\\cos\\theta, \\qquad F_{\\parallel} = mg\\sin\\theta$$

| Quantity | Formula | SI Unit | Type |
| --- | --- | --- | --- |
| Net Force | $F_{\\text{net}} = ma$ | $\\text{N}$ | Vector |
| Kinetic Friction | $f_k = \\mu_k N$ | $\\text{N}$ | Vector |
| Linear Momentum | $p = mv$ | $\\text{kg}\\cdot\\text{m/s}$ | Vector |
| Kinetic Energy | $K = \\frac{1}{2}mv^2$ | $\\text{J}$ | Scalar |

## L4: Momentum, Impulse & Rotational Dynamics
- **Impulse–Momentum Theorem:** Net impulse equals change in momentum.
$$J = F_{\\text{net}}\\Delta t = \\Delta p = m(v_f - v_i)$$
- **Collisions:** Elastic collisions conserve both **momentum and kinetic energy**; inelastic collisions conserve **momentum only**.
- **Centripetal Acceleration & Torque:**
$$a_c = \\frac{v^2}{r}, \\qquad \\tau = rF\\sin\\theta$$

## ALL FORMULAS

Final Velocity (1D UAM)
$$v_f = v_i + at$$

Displacement (1D UAM)
$$\\Delta x = v_i t + \\frac{1}{2}at^2$$

Projectile Range
$$R = \\frac{v_0^2\\sin(2\\theta)}{g}$$

Newton's Second Law
$$F_{\\text{net}} = ma$$

Kinetic Friction
$$f_k = \\mu_k N$$

Impulse-Momentum Theorem
$$J = F_{\\text{net}}\\Delta t = \\Delta p$$

Centripetal Acceleration
$$a_c = \\frac{v^2}{r}$$

Torque
$$\\tau = rF\\sin\\theta$$`,
  },
  {
    title: 'Physics III — Summative Test #1 Reviewer (Electrostatics, Circuits & Induction)',
    course: 'Physics 3',
    extractedText: `## L1: Electric Charges & Coulomb's Law

### Electrostatic Force & Field
- **Elementary charge:** $e = 1.602 \\times 10^{-19}\\text{ C}$. Like charges repel; opposite charges attract; total electric charge is conserved.
- **Coulomb's Law:** Magnitude of electrostatic force between two point charges.
$$F_e = k\\frac{|q_1 q_2|}{r^2}$$
- **Electric Field ($E$):** Force per unit positive test charge ($\\text{N/C}$ or $\\text{V/m}$), pointing **away** from positive charges and **toward** negative charges.
$$E = \\frac{F_e}{q} = k\\frac{|Q|}{r^2}$$
- Where:
• $k = 8.99 \\times 10^9\\text{ N}\\cdot\\text{m}^2/\\text{C}^2$ (Coulomb's Constant)
• $q_1, q_2, Q$ = electric charges ($\\text{C}$), $r$ = separation distance ($\\text{m}$)

## L2: Electric Current, Ohm's Law & DC Circuits

### Current, Resistance & Power
- **Electric Current ($I$):** Rate of charge flow ($1\\text{ A} = 1\\text{ C/s}$).
- **Ohm's Law:** For ohmic conductors at constant temperature:
$$V = IR$$
- **Electric Power ($P$):** Rate of electrical energy transfer in Watts ($\\text{W}$):
$$P = VI = I^2 R = \\frac{V^2}{R}$$

### Series vs Parallel DC Circuits
| Circuit Property | Series Circuit | Parallel Circuit |
| --- | --- | --- |
| Current ($I$) | **Same** through every resistor | Splits across branches ($I_T = I_1 + I_2 + \\dots$) |
| Voltage ($V$) | Divides across resistors ($V_T = V_1 + V_2 + \\dots$) | **Same** across every branch |
| Equivalent Resistance | $R_{\\text{eq}} = R_1 + R_2 + \\dots$ (increases) | $\\frac{1}{R_{\\text{eq}}} = \\frac{1}{R_1} + \\frac{1}{R_2} + \\dots$ (decreases) |

## L3: Magnetism & Electromagnetic Induction

### Magnetic Fields
- **Long Straight Wire:** Direction follows the right-hand grip rule; $\\mu_0 = 4\\pi \\times 10^{-7}\\text{ T}\\cdot\\text{m/A}$.
$$B = \\frac{\\mu_0 I}{2\\pi r}$$
- **Inside a Long Solenoid:** Uniform field along the axis where $n = N/L$ (turns per meter):
$$B = \\mu_0 n I$$

### Faraday's & Lenz's Laws
- **Magnetic Flux ($\\Phi_B$):** Measure of magnetic field lines passing through area $A$ (in Webers, $\\text{Wb}$):
$$\\Phi_B = BA\\cos\\theta$$
- **Faraday's Law of Induction:** Induced EMF is proportional to the rate of change of magnetic flux:
$$\\varepsilon = -N\\frac{\\Delta \\Phi_B}{\\Delta t}$$
- **Lenz's Law:** The negative sign shows that induced current creates a magnetic field **opposing** the change in flux that produced it.

## ALL FORMULAS

Coulomb's Law
$$F_e = k\\frac{|q_1 q_2|}{r^2}$$

Electric Field of a Point Charge
$$E = k\\frac{|Q|}{r^2}$$

Ohm's Law
$$V = IR$$

Electric Power
$$P = VI = I^2R = \\frac{V^2}{R}$$

Magnetic Field (Straight Wire)
$$B = \\frac{\\mu_0 I}{2\\pi r}$$

Solenoid Magnetic Field
$$B = \\mu_0 n I$$

Magnetic Flux
$$\\Phi_B = BA\\cos\\theta$$

Faraday's Law of Induction
$$\\varepsilon = -N\\frac{\\Delta\\Phi_B}{\\Delta t}$$`,
  },
];

export const SAMPLE_REVIEWER_STUDY_SETS: SampleReviewerStudySetTemplate[] = [
  {
    title: 'Physics II — Summative Test #1 Reviewer (Sample)',
    course: 'Physics 2',
    reviewerSummary: SEED_PHYSICS_MATERIALS[0].extractedText,
    flashcards: [
      {
        front: "State Newton's Law of Universal Gravitation and its formula.",
        back: 'Every particle attracts every other particle with a force directly proportional to the product of their masses and inversely proportional to the square of center distance: $F_g = G\\frac{m_1 m_2}{r^2}$ where $G = 6.67 \\times 10^{-11}\\text{ N}\\cdot\\text{m}^2/\\text{kg}^2$.',
      },
      {
        front: 'How do doubling one mass and doubling the distance $r$ affect gravitational force $F_g$?',
        back: 'Doubling one mass doubles $F_g$ ($\\times 2$); doubling center-to-center distance $r$ cuts $F_g$ to $\\frac{1}{4}$ because $F_g \\propto \\frac{1}{r^2}$.',
      },
      {
        front: 'What is the formula for gravitational acceleration $g$ on a planet of mass $M$ and radius $r$?',
        back: '$g = \\frac{GM}{r^2}$ (measured in $\\text{m/s}^2$). It depends only on planet mass $M$ and distance $r$ from the center.',
      },
      {
        front: 'Contrast Mass vs Weight when moving a $10\\text{ kg}$ object from Earth to the Moon.',
        back: 'Mass stays **$10\\text{ kg}$** everywhere (scalar amount of matter). Weight changes from $98\\text{ N}$ on Earth ($g = 9.8\\text{ m/s}^2$) to **$16.2\\text{ N}$** on the Moon ($g = 1.62\\text{ m/s}^2$) using $W = mg$.',
      },
      {
        front: 'How is orbital distance $r$ calculated for a satellite at altitude $h$ above Earth?',
        back: '$r = R_E + h$, where $R_E$ is Earth’s radius and $h$ is altitude above the surface.',
      },
      {
        front: 'What is the formula for Gravitational Potential Energy $U$ of a satellite in orbit?',
        back: '$U = -\\frac{GMm}{r}$ (in $\\text{J}$). As distance $r$ increases, $U$ increases toward $0$ (becomes less negative).',
      },
      {
        front: 'Distinguish between Fluid Statics and Fluid Dynamics.',
        back: '**Fluid Statics** studies fluids at rest; **Fluid Dynamics** studies fluids in motion where shear stress causes continuous flow.',
      },
      {
        front: 'How do Liquids and Gases differ in volume and compressibility?',
        back: 'Liquids have a **nearly fixed (definite) volume** and **low compressibility**; gases **expand to fill their container** and have **high compressibility**.',
      },
      {
        front: 'Define Density and state its formula and SI unit.',
        back: 'Density is mass per unit volume: $\\rho = \\frac{m}{V}$, with SI unit $\\text{kg/m}^3$. Objects less dense than a fluid float.',
      },
      {
        front: 'Define Dynamic Viscosity $\\eta$ and how temperature affects liquid viscosity.',
        back: '$\\eta = \\frac{Fd}{Av}$ (SI unit $\\text{Pa}\\cdot\\text{s}$), measuring internal friction between fluid layers. For liquids, viscosity **decreases** as temperature rises.',
      },
      {
        front: 'Define Surface Tension $\\gamma$ with its equation and SI unit.',
        back: 'Cohesive force acting along a liquid surface like a stretched elastic membrane: $\\gamma = \\frac{F}{L}$ (SI unit $\\text{N/m}$).',
      },
      {
        front: 'What does the negative sign in Fluid Compressibility $\\kappa = -\\frac{1}{V_0}\\frac{\\Delta V}{\\Delta P}$ signify?',
        back: 'The negative sign shows that fluid volume **decreases** ($\\Delta V < 0$) when applied pressure **increases** ($\\Delta P > 0$), keeping $\\kappa$ positive ($\\text{Pa}^{-1}$).',
      },
      {
        front: 'Compare the pressure equations for Solids vs Fluids at rest.',
        back: 'General/Solids: $P = \\frac{F}{A}$. Hydrostatic Fluid at depth $h$: $P = \\rho gh$ (both in Pascals, $1\\text{ Pa} = 1\\text{ N/m}^2$).',
      },
    ],
    quizQuestions: [
      {
        type: 'mcq',
        question: 'If the distance $r$ between two masses is doubled while both masses remain unchanged, what happens to the gravitational force $F_g$?',
        choices: [
          'It decreases to one-fourth ($\\frac{1}{4}F_g$)',
          'It decreases to one-half ($\\frac{1}{2}F_g$)',
          'It doubles ($2F_g$)',
          'It quadruples ($4F_g$)',
        ],
        correctIndex: 0,
        explanation: 'By $F_g = G\\frac{m_1 m_2}{r^2}$, gravitational force follows an inverse-square law with distance ($1/2^2 = 1/4$).',
      },
      {
        type: 'mcq',
        question: 'An astronaut has a mass of $60\\text{ kg}$ on Earth. What is their mass on the Moon ($g = 1.62\\text{ m/s}^2$)?',
        choices: ['$60\\text{ kg}$', '$9.7\\text{ kg}$', '$97.2\\text{ kg}$', '$588\\text{ kg}$'],
        correctIndex: 0,
        explanation: 'Mass measures the amount of matter and never changes with location; only weight ($W = mg$) changes.',
      },
      {
        type: 'true_false',
        question: 'For a satellite orbiting Earth at altitude $h$, the distance $r$ in $g = \\frac{GM}{r^2}$ equals $R_E + h$.',
        choices: ['True', 'False'],
        correctIndex: 0,
        explanation: '$r$ must always be measured from Earth’s center, which equals Earth’s radius $R_E$ plus surface altitude $h$.',
      },
      {
        type: 'mcq',
        question: 'Which fluid property measures a fluid’s internal resistance to flow between moving layers?',
        choices: ['Dynamic viscosity ($\\eta$)', 'Surface tension ($\\gamma$)', 'Compressibility ($\\kappa$)', 'Hydrostatic pressure ($P$)'],
        correctIndex: 0,
        explanation: 'Viscosity $\\eta = \\frac{Fd}{Av}$ quantifies internal friction between adjacent fluid layers.',
      },
      {
        type: 'true_false',
        question: 'Heating liquid cooking oil generally increases its dynamic viscosity.',
        choices: ['True', 'False'],
        correctIndex: 1,
        explanation: 'For liquids, raising temperature weakens cohesive forces between molecules so viscosity decreases.',
      },
      {
        type: 'short_answer',
        question: 'A $10\\text{ kg}$ block rests on Earth where $g = 9.8\\text{ m/s}^2$. Calculate its weight in Newtons ($\\text{N}$).',
        choices: [],
        correctIndex: 0,
        acceptableAnswers: ['98 N', '98N', '98'],
        explanation: 'Using $W = mg = (10\\text{ kg})(9.8\\text{ m/s}^2) = 98\\text{ N}$.',
      },
    ],
  },
];
