import type { AnnouncementRecord, CourseRecord, SessionRecord } from './domain.ts';
import type { PublicOverview } from '../types/app.ts';

export const ENGINEERING_EXAMS = 'JEE,CUET,Boards Percentage,College Entrance';

export interface BranchSeed {
  code: string;
  name: string;
  department: string;
  intakeCapacity: number;
  tuitionPerYear: number;
  minPercentage: string;
  maxRank: number;
  requiresDomicileForQuota: boolean;
  description: string;
}

export const ENGINEERING_BRANCHES: BranchSeed[] = [
  { code: 'CSE', name: 'Computer Science and Engineering (CSE)', department: 'Department of Computer Science & IT', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '75.00', maxRank: 15000, requiresDomicileForQuota: true, description: 'Core computing systems, algorithms, software engineering, and distributed platforms.' },
  { code: 'IT', name: 'Information Technology (IT)', department: 'Department of Computer Science & IT', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '72.00', maxRank: 22000, requiresDomicileForQuota: true, description: 'Enterprise software, networking infrastructure, databases, and web technologies.' },
  { code: 'CSE-AIML', name: 'Computer Science and Engineering – Artificial Intelligence and Machine Learning (CSE-AIML)', department: 'Department of Computer Science & IT', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '75.00', maxRank: 14000, requiresDomicileForQuota: true, description: 'Neural networks, deep learning, natural language processing, and intelligent systems.' },
  { code: 'CSE-DS', name: 'Computer Science and Engineering – Data Science (CSE-DS)', department: 'Department of Computer Science & IT', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '72.00', maxRank: 18000, requiresDomicileForQuota: true, description: 'Statistical modeling, data engineering pipelines, analytics, and predictive systems.' },
  { code: 'CSE-CS', name: 'Computer Science and Engineering – Cyber Security', department: 'Department of Computer Science & IT', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '72.00', maxRank: 20000, requiresDomicileForQuota: true, description: 'Cryptography, network defense, digital forensics, and secure software architecture.' },
  { code: 'CSE-IOT', name: 'Computer Science and Engineering – Internet of Things (IoT)', department: 'Department of Computer Science & IT', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '70.00', maxRank: 25000, requiresDomicileForQuota: true, description: 'Connected device software, edge computing protocols, and smart sensor networks.' },
  { code: 'CSE-CC', name: 'Computer Science and Engineering – Cloud Computing', department: 'Department of Computer Science & IT', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '70.00', maxRank: 24000, requiresDomicileForQuota: true, description: 'Virtualization, Kubernetes orchestration, cloud-native architecture, and DevOps.' },
  { code: 'CSE-BC', name: 'Computer Science and Engineering – Blockchain Technology', department: 'Department of Computer Science & IT', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '70.00', maxRank: 28000, requiresDomicileForQuota: false, description: 'Distributed ledgers, consensus algorithms, smart contracts, and applied cryptography.' },
  { code: 'CSE-BDA', name: 'Computer Science and Engineering – Big Data Analytics', department: 'Department of Computer Science & IT', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '70.00', maxRank: 26000, requiresDomicileForQuota: false, description: 'Large-scale data processing, distributed storage engines, and real-time streaming.' },
  { code: 'MECH', name: 'Mechanical Engineering', department: 'Department of Core Engineering', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '65.00', maxRank: 42000, requiresDomicileForQuota: true, description: 'Thermodynamics, fluid mechanics, CAD/CAM design, and modern manufacturing systems.' },
  { code: 'CIVIL', name: 'Civil Engineering', department: 'Department of Core Engineering', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '60.00', maxRank: 50000, requiresDomicileForQuota: true, description: 'Structural engineering, geotechnical analysis, transportation, and urban infrastructure.' },
  { code: 'EE', name: 'Electrical Engineering', department: 'Department of Electrical & Electronics', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '65.00', maxRank: 38000, requiresDomicileForQuota: true, description: 'Power systems, electrical machines, smart grids, and high-voltage engineering.' },
  { code: 'ECE', name: 'Electronics and Communication Engineering (ECE)', department: 'Department of Electrical & Electronics', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '70.00', maxRank: 26000, requiresDomicileForQuota: true, description: 'Signal processing, wireless communications, VLSI circuits, and embedded systems.' },
  { code: 'EEE', name: 'Electronics and Electrical Engineering (EEE)', department: 'Department of Electrical & Electronics', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '65.00', maxRank: 36000, requiresDomicileForQuota: true, description: 'Integrated power electronics, control engineering, and renewable energy systems.' },
  { code: 'CHEM', name: 'Chemical Engineering', department: 'Department of Core Engineering', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '65.00', maxRank: 45000, requiresDomicileForQuota: false, description: 'Process engineering, reaction kinetics, petrochemicals, and sustainable materials.' },
  { code: 'BIOTECH', name: 'Biotechnology Engineering', department: 'Department of Core Engineering', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '65.00', maxRank: 45000, requiresDomicileForQuota: false, description: 'Bioprocess engineering, molecular biology, bioinformatics, and biomedical systems.' },
  { code: 'ELEC', name: 'Electronics Engineering', department: 'Department of Electrical & Electronics', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '68.00', maxRank: 32000, requiresDomicileForQuota: false, description: 'Analog and digital circuit design, microelectronics, and semiconductor devices.' },
  { code: 'ELCE', name: 'Electrical and Computer Engineering', department: 'Department of Electrical & Electronics', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '70.00', maxRank: 27000, requiresDomicileForQuota: false, description: 'Bridging electrical power systems, computer architecture, and embedded software.' },
  { code: 'ECSE', name: 'Electronics and Computer Engineering', department: 'Department of Electrical & Electronics', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '70.00', maxRank: 26000, requiresDomicileForQuota: false, description: 'Hardware-software co-design, FPGA computing, and intelligent embedded devices.' },
  { code: 'RAE', name: 'Robotics and Automation Engineering', department: 'Department of Robotics & Emerging Tech', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '70.00', maxRank: 28000, requiresDomicileForQuota: false, description: 'Autonomous mobile robotics, industrial manipulators, kinematics, and sensor fusion.' },
  { code: 'AR', name: 'Automation and Robotics', department: 'Department of Robotics & Emerging Tech', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '68.00', maxRank: 30000, requiresDomicileForQuota: false, description: 'Industrial automation, PLC/SCADA control loops, mechatronics, and robotic cells.' },
  { code: 'IOT', name: 'Internet of Things (IoT)', department: 'Department of Robotics & Emerging Tech', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '68.00', maxRank: 30000, requiresDomicileForQuota: false, description: 'Sensor hardware, low-power wireless protocols, firmware, and cyber-physical systems.' },
  { code: 'QCE', name: 'Quantum Computing Engineering', department: 'Department of Robotics & Emerging Tech', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '78.00', maxRank: 12000, requiresDomicileForQuota: false, description: 'Quantum mechanics for computing, qubits, quantum algorithms, and cryogenic hardware.' },
  { code: 'NUC', name: 'Nuclear Engineering', department: 'Department of Core Engineering', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '70.00', maxRank: 30000, requiresDomicileForQuota: false, description: 'Reactor physics, radiation safety, nuclear materials, and clean energy systems.' },
  { code: 'MSE', name: 'Materials Science and Engineering', department: 'Department of Core Engineering', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '65.00', maxRank: 38000, requiresDomicileForQuota: false, description: 'Metallurgy, polymers, nanomaterials, ceramics, and aerospace composite engineering.' },
  { code: 'COMP-ENG', name: 'Computational Engineering', department: 'Department of Robotics & Emerging Tech', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '74.00', maxRank: 18000, requiresDomicileForQuota: false, description: 'Scientific computing, numerical simulation, finite element modeling, and HPC.' },
  { code: 'MAC', name: 'Mathematics and Computing', department: 'Department of Computer Science & IT', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '76.00', maxRank: 14000, requiresDomicileForQuota: false, description: 'Pure and applied mathematics paired with theoretical computer science and algorithms.' },
  { code: 'CSBS', name: 'Computer Science and Business Systems', department: 'Department of Computer Science & IT', intakeCapacity: 120, tuitionPerYear: 240000, minPercentage: '72.00', maxRank: 22000, requiresDomicileForQuota: false, description: 'Core computer science integrated with engineering economics, analytics, and systems.' },
];

export const SEED_SESSIONS: Omit<SessionRecord, 'id'>[] = [
  {
    name: '2027–28 Academic Cycle',
    code: 'FALL-2027',
    startDate: '2027-01-15',
    endDate: '2027-06-30',
    status: 'active',
    description: 'Primary B.Tech engineering admission intake across all 28 branches.',
  },
  {
    name: 'Spring 2028 Early Intake',
    code: 'SPR-2028',
    startDate: '2027-09-01',
    endDate: '2027-11-30',
    status: 'upcoming',
    description: 'Early engineering transfer and research track admission cycle.',
  },
];

export const SEED_ANNOUNCEMENTS: Omit<AnnouncementRecord, 'id' | 'createdAt'>[] = [
  {
    title: 'Incoming Class Orientation Programme 2027',
    category: 'Orientation',
    content:
      'Welcome keynote for all confirmed B.Tech engineering entrants, followed by branch breakout sessions, faculty introductions, and campus ID collection.',
    eventDate: '2027-08-04',
    eventTime: '09:30 AM – 04:00 PM',
    venue: 'Main Auditorium, North Academic Block',
    targetAudience: 'Confirmed Students',
    isPinned: true,
    createdBy: 'Office of Student Affairs',
  },
  {
    title: 'Final Document Verification Deadline — Round 1',
    category: 'Deadline',
    content:
      'All provisionally admitted applicants from Round 1 must upload corrected or missing Class 12 marksheets, transfer certificates, and migration certificates before 5:00 PM.',
    eventDate: '2027-06-15',
    eventTime: '05:00 PM IST',
    venue: 'Online Portal Upload',
    targetAudience: 'All Applicants',
    isPinned: true,
    createdBy: 'Admissions Committee',
  },
  {
    title: 'Engineering Lab & Workshop Safety Induction',
    category: 'Academic',
    content:
      'Mandatory onboarding session covering lab computing access, Git workspace setup, electrical and mechanical workshop safety, and first-year engineering projects.',
    eventDate: '2027-08-06',
    eventTime: '10:00 AM – 12:30 PM',
    venue: 'Innovation Commons, Hall 2B',
    targetAudience: 'All Engineering Departments',
    isPinned: false,
    createdBy: 'Department Chair Office',
  },
  {
    title: 'Campus Tour & Library Commons Open House',
    category: 'Event',
    content:
      'Guided walking tour covering the central library reading rooms, residence halls, sports complex, health clinic, and student union lounges.',
    eventDate: '2027-08-05',
    eventTime: '02:00 PM – 05:00 PM',
    venue: 'Central Quad Fountain',
    targetAudience: 'Confirmed Students & Families',
    isPinned: false,
    createdBy: 'Campus Life Office',
  },
  {
    title: 'Round 2 Admission Decision Release Notice',
    category: 'Announcement',
    content:
      'Applicants currently marked as Documents Verified will receive Round 2 seat offers directly on their Student Portal dashboard and registered email.',
    eventDate: '2027-06-28',
    eventTime: '03:00 PM IST',
    venue: 'Student Portal Dashboard',
    targetAudience: 'Verified Applicants',
    isPinned: false,
    createdBy: 'Admissions Office',
  },
];

const FALLBACK_COURSES: CourseRecord[] = [...ENGINEERING_BRANCHES]
  .sort((a, b) => a.department.localeCompare(b.department) || a.name.localeCompare(b.name))
  .map((b, idx) => ({
    id: idx + 1,
    code: b.code,
    name: b.name,
    department: b.department,
    degreeLevel: 'B.Tech',
    durationYears: 4,
    intakeCapacity: b.intakeCapacity,
    tuitionPerYear: b.tuitionPerYear,
    minPercentage: b.minPercentage,
    maxRank: b.maxRank,
    acceptedExams: ENGINEERING_EXAMS,
    reservedCategoryRelaxation: '5.00',
    requiresDomicileForQuota: b.requiresDomicileForQuota,
    description: b.description,
    branches: b.name,
    isActive: true,
  }));

export const FALLBACK_PUBLIC_OVERVIEW: PublicOverview = {
  sessions: SEED_SESSIONS.map((s, idx) => ({ id: idx + 1, ...s })),
  courses: FALLBACK_COURSES,
  announcements: SEED_ANNOUNCEMENTS.map((a, idx) => ({
    id: idx + 1,
    ...a,
    createdAt: '2027-01-15T00:00:00.000Z',
  })),
  stats: {
    activePrograms: FALLBACK_COURSES.length,
    totalSeats: FALLBACK_COURSES.reduce((sum, c) => sum + c.intakeCapacity, 0),
    applicationsProcessed: 0,
  },
};
