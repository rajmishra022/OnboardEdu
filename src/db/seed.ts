import { count, eq } from 'drizzle-orm';
import { db, ensureDatabaseSchema } from './index.ts';
import {
  admissionSessions,
  announcements,
  applications,
  auditLogs,
  courses,
  documents,
  onboardingTasks,
  users,
} from './schema.ts';
import {
  buildOnboardingChecklist,
  DOCUMENT_SLOT_TEMPLATES,
  evaluateCourseEligibility,
} from '../lib/domain.ts';

function makeSampleSvgDataBase64(title: string, subtitle: string, meta: string): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520">
    <rect width="800" height="520" fill="#ffffff"/>
    <rect x="28" y="28" width="744" height="464" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
    <rect x="28" y="28" width="744" height="72" fill="#0b1f3a"/>
    <text x="58" y="72" fill="#ffffff" font-family="Arial, sans-serif" font-size="22" font-weight="700">ONBOARDEDU VERIFIED SAMPLE RECORD</text>
    <text x="58" y="156" fill="#0f172a" font-family="Arial, sans-serif" font-size="28" font-weight="700">${esc(title)}</text>
    <text x="58" y="196" fill="#475569" font-family="Arial, sans-serif" font-size="17">${esc(subtitle)}</text>
    <line x1="58" y1="226" x2="742" y2="226" stroke="#cbd5e1" stroke-width="1"/>
    <text x="58" y="274" fill="#1e293b" font-family="monospace" font-size="15">${esc(meta)}</text>
    <text x="58" y="324" fill="#64748b" font-family="Arial, sans-serif" font-size="14">Digital preview record generated for admissions workflow review.</text>
    <rect x="58" y="388" width="220" height="44" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1"/>
    <text x="76" y="416" fill="#1d4ed8" font-family="Arial, sans-serif" font-size="14" font-weight="700">RECORD ID VERIFIED</text>
    <text x="540" y="438" fill="#94a3b8" font-family="Arial, sans-serif" font-size="13">Academic Cycle 2027–28</text>
  </svg>`;
  return Buffer.from(svg, 'utf-8').toString('base64');
}

const ENGINEERING_EXAMS = 'JEE,CUET,Boards Percentage,College Entrance';

const ENGINEERING_BRANCHES = [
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

let seedPromise: Promise<void> | null = null;

export async function ensureSeedData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeedInternal().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  await seedPromise;
}

async function runSeedInternal(): Promise<void> {
  await ensureDatabaseSchema();
  const [{ value: courseCount }] = await db.select({ value: count() }).from(courses);
  if (courseCount > 0) return;

  const insertedSessions = await db
    .insert(admissionSessions)
    .values([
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
    ])
    .returning();

  const activeSession = insertedSessions[0];

  const insertedCourses = await db
    .insert(courses)
    .values(
      ENGINEERING_BRANCHES.map((b) => ({
        ...b,
        degreeLevel: 'B.Tech',
        durationYears: 4,
        acceptedExams: ENGINEERING_EXAMS,
        reservedCategoryRelaxation: '5.00',
        branches: b.name,
        isActive: true,
      })),
    )
    .returning();

  const byCode = new Map(insertedCourses.map((c) => [c.code, c]));
  const cse = byCode.get('CSE')!;
  const it = byCode.get('IT')!;
  const aiml = byCode.get('CSE-AIML')!;
  const ds = byCode.get('CSE-DS')!;
  const cs = byCode.get('CSE-CS')!;
  const cc = byCode.get('CSE-CC')!;
  const ece = byCode.get('ECE')!;
  const elec = byCode.get('ELEC')!;
  const mech = byCode.get('MECH')!;
  const rae = byCode.get('RAE')!;
  const csbs = byCode.get('CSBS')!;

  const demoApplicants = [
    {
      uid: 'demo-student-ananya',
      email: 'ananya.sharma@applicant.onboardedu.edu',
      fullName: 'Ananya Sharma',
      phone: '+91 98201 44120',
      city: 'Bengaluru',
      state: 'Karnataka',
      domicileState: 'Karnataka',
      category: 'General',
      class10Pct: '95.40',
      class12Pct: '93.80',
      exam: 'JEE',
      score: '98.4 percentile',
      rank: 6420,
      firstCourse: aiml,
      secondCourse: cse,
      status: 'onboarding_in_progress',
      docsProfile: 'all_verified',
      completedTasksCount: 4,
      decisionReason: 'Strong JEE rank and academic consistency across Class 10 and 12.',
    },
    {
      uid: 'demo-student-rohan',
      email: 'rohan.verma@applicant.onboardedu.edu',
      fullName: 'Rohan Verma',
      phone: '+91 98114 77892',
      city: 'New Delhi',
      state: 'Delhi',
      domicileState: 'Delhi',
      category: 'General',
      class10Pct: '91.20',
      class12Pct: '89.60',
      exam: 'JEE',
      score: '95.8 percentile',
      rank: 14210,
      firstCourse: ece,
      secondCourse: elec,
      status: 'admitted',
      docsProfile: 'all_verified',
      completedTasksCount: 0,
      decisionReason: 'Offer issued for Electronics and Communication Engineering (ECE).',
    },
    {
      uid: 'demo-student-meera',
      email: 'meera.nair@applicant.onboardedu.edu',
      fullName: 'Meera Nair',
      phone: '+91 94471 22905',
      city: 'Kochi',
      state: 'Kerala',
      domicileState: 'Kerala',
      category: 'OBC',
      class10Pct: '92.00',
      class12Pct: '88.40',
      exam: 'JEE',
      score: '96.2 percentile',
      rank: 9120,
      firstCourse: ds,
      secondCourse: it,
      status: 'documents_pending',
      docsProfile: 'correction_needed',
      completedTasksCount: 0,
      decisionReason: '',
    },
    {
      uid: 'demo-student-kabir',
      email: 'kabir.desai@applicant.onboardedu.edu',
      fullName: 'Kabir Desai',
      phone: '+91 98250 61344',
      city: 'Ahmedabad',
      state: 'Gujarat',
      domicileState: 'Gujarat',
      category: 'General',
      class10Pct: '88.60',
      class12Pct: '85.20',
      exam: 'College Entrance',
      score: '94.8 percentile',
      rank: 18400,
      firstCourse: it,
      secondCourse: csbs,
      status: 'under_review',
      docsProfile: 'pending_review',
      completedTasksCount: 0,
      decisionReason: '',
    },
    {
      uid: 'demo-student-priya',
      email: 'priya.kulkarni@applicant.onboardedu.edu',
      fullName: 'Priya Kulkarni',
      phone: '+91 97654 11890',
      city: 'Pune',
      state: 'Maharashtra',
      domicileState: 'Maharashtra',
      category: 'EWS',
      class10Pct: '94.10',
      class12Pct: '91.50',
      exam: 'JEE',
      score: '97.1 percentile',
      rank: 4820,
      firstCourse: rae,
      secondCourse: mech,
      status: 'confirmed',
      docsProfile: 'all_verified',
      completedTasksCount: 1,
      decisionReason: 'Admission confirmed; onboarding checklist initialized.',
    },
    {
      uid: 'demo-student-vikram',
      email: 'vikram.reddy@applicant.onboardedu.edu',
      fullName: 'Vikram Reddy',
      phone: '+91 99890 34512',
      city: 'Hyderabad',
      state: 'Telangana',
      domicileState: 'Telangana',
      category: 'General',
      class10Pct: '86.00',
      class12Pct: '82.40',
      exam: 'JEE',
      score: '95.4 percentile',
      rank: 7850,
      firstCourse: cc,
      secondCourse: cs,
      status: 'documents_verified',
      docsProfile: 'all_verified',
      completedTasksCount: 0,
      decisionReason: '',
    },
    {
      uid: 'demo-student-siddharth',
      email: 'siddharth.patel@applicant.onboardedu.edu',
      fullName: 'Siddharth Patel',
      phone: '+91 98981 55209',
      city: 'Surat',
      state: 'Gujarat',
      domicileState: 'Gujarat',
      category: 'General',
      class10Pct: '74.50',
      class12Pct: '68.20',
      exam: 'JEE',
      score: '72.1 percentile',
      rank: 54200,
      firstCourse: cse,
      secondCourse: mech,
      status: 'rejected',
      docsProfile: 'rejected_one',
      completedTasksCount: 0,
      decisionReason: 'Class 12 qualifying marks (68.2%) and JEE rank (54,200) did not meet the minimum CSE threshold.',
    },
    {
      uid: 'demo-student-isha',
      email: 'isha.bhatia@applicant.onboardedu.edu',
      fullName: 'Isha Bhatia',
      phone: '+91 98109 88321',
      city: 'Chandigarh',
      state: 'Chandigarh',
      domicileState: 'Chandigarh',
      category: 'General',
      class10Pct: '96.20',
      class12Pct: '94.40',
      exam: 'JEE',
      score: '97.9 percentile',
      rank: 8950,
      firstCourse: cs,
      secondCourse: cse,
      status: 'submitted',
      docsProfile: 'pending_review',
      completedTasksCount: 0,
      decisionReason: '',
    },
  ];

  for (let i = 0; i < demoApplicants.length; i++) {
    const item = demoApplicants[i];
    const [u] = await db
      .insert(users)
      .values({
        uid: item.uid,
        email: item.email,
        fullName: item.fullName,
        role: 'student',
        phone: item.phone,
        city: item.city,
        state: item.state,
        domicileState: item.domicileState,
        category: item.category,
        class10Board: 'CBSE',
        class10Year: 2024,
        class10Percentage: item.class10Pct,
        class12Board: 'CBSE',
        class12Year: 2026,
        class12Percentage: item.class12Pct,
        academicStream: 'Science (PCM)',
        entranceExam: item.exam,
        examRollNumber: `${item.exam.replace(/\s+/g, '').toUpperCase().slice(0, 4)}-2027-${1020 + i}`,
        examScore: item.score,
        examRank: item.rank,
        examYear: 2027,
      })
      .onConflictDoNothing()
      .returning();

    const userRow = u || (await db.select().from(users).where(eq(users.uid, item.uid)).limit(1))[0];
    const eligibility = evaluateCourseEligibility(item.firstCourse, {
      percentage: Number(item.class12Pct),
      rank: item.rank,
      entranceExam: item.exam,
      category: item.category,
      domicileState: item.domicileState,
    });

    const appNo = `OED-2027-${1041 + i}`;
    const [appRow] = await db
      .insert(applications)
      .values({
        applicationNumber: appNo,
        userId: userRow.id,
        sessionId: activeSession.id,
        fullName: item.fullName,
        email: item.email,
        phone: item.phone,
        dateOfBirth: `200${7 - (i % 2)}-0${(i % 8) + 1}-1${i}`,
        gender: i % 2 === 0 ? 'Female' : 'Male',
        address: `${14 + i} University Enclave, Civil Lines`,
        city: item.city,
        state: item.state,
        domicileState: item.domicileState,
        category: item.category,
        guardianName: `${item.fullName.split(' ')[1]} Parent`,
        guardianPhone: '+91 98000 11223',
        class10Board: 'CBSE',
        class10Year: 2024,
        class10Percentage: item.class10Pct,
        class12Board: 'CBSE',
        class12Year: 2026,
        class12Percentage: item.class12Pct,
        academicStream: 'Science (PCM)',
        entranceExam: item.exam,
        examRollNumber: `${item.exam.replace(/\s+/g, '').toUpperCase().slice(0, 4)}-2027-${1020 + i}`,
        examScore: item.score,
        examRank: item.rank,
        examYear: 2027,
        firstCourseId: item.firstCourse.id,
        secondCourseId: item.secondCourse.id,
        allocatedCourseId: ['admitted', 'confirmed', 'onboarding_in_progress', 'onboarding_completed'].includes(
          item.status,
        )
          ? item.firstCourse.id
          : null,
        preferredBranch: item.firstCourse.name,
        statementOfPurpose: `Passionate about pursuing ${item.firstCourse.name}.`,
        eligibilityStatus: eligibility.status,
        eligibilityNotes: eligibility.reasons.join(' '),
        status: item.status,
        decisionReason: item.decisionReason,
      })
      .returning();

    const docValues = DOCUMENT_SLOT_TEMPLATES.map((tpl) => {
      const isRequired =
        tpl.requiredByDefault ||
        (tpl.docType === 'category_certificate' && item.category !== 'General') ||
        (tpl.docType === 'domicile_certificate' && item.firstCourse.requiresDomicileForQuota);

      let docStatus = 'not_uploaded';
      let reviewReason = '';
      let fileName = '';
      let mimeType = '';
      let fileSize = 0;
      let fileData = '';
      let uploadedAt: Date | null = null;
      let reviewedAt: Date | null = null;
      let reviewedBy = '';

      if (isRequired || tpl.docType === 'photograph') {
        const shouldUpload = !(item.docsProfile === 'correction_needed' && tpl.docType === 'migration_certificate');
        if (shouldUpload) {
          fileName = `${item.fullName.toLowerCase().replace(/\s+/g, '_')}_${tpl.docType}.svg`;
          mimeType = 'image/svg+xml';
          fileData = makeSampleSvgDataBase64(
            tpl.label,
            `Applicant: ${item.fullName} · ${appNo}`,
            `Exam: ${item.exam} · Rank: ${item.rank.toLocaleString()} · Class 12: ${item.class12Pct}%`,
          );
          fileSize = Math.round((fileData.length * 3) / 4);
          uploadedAt = new Date(Date.now() - (10 - i) * 86400000);

          if (item.docsProfile === 'all_verified') {
            docStatus = 'verified';
            reviewedBy = 'Dr. Kavita Rao';
            reviewedAt = new Date(Date.now() - (5 - (i % 4)) * 86400000);
          } else if (item.docsProfile === 'correction_needed') {
            if (tpl.docType === 'entrance_scorecard') {
              docStatus = 'correction_required';
              reviewReason = 'Scorecard scan is cropped near the roll number. Please re-upload the full PDF or image.';
              reviewedBy = 'Dr. Kavita Rao';
              reviewedAt = new Date(Date.now() - 86400000);
            } else if (tpl.docType === 'class_10_marksheet' || tpl.docType === 'class_12_marksheet') {
              docStatus = 'verified';
              reviewedBy = 'Dr. Kavita Rao';
              reviewedAt = new Date(Date.now() - 172800000);
            } else {
              docStatus = 'pending_verification';
            }
          } else if (item.docsProfile === 'rejected_one' && tpl.docType === 'entrance_scorecard') {
            docStatus = 'rejected';
            reviewReason = 'Document rank does not match entered application rank cutoff.';
            reviewedBy = 'Dr. Kavita Rao';
            reviewedAt = new Date(Date.now() - 172800000);
          } else {
            docStatus = tpl.docType === 'class_10_marksheet' ? 'under_review' : 'pending_verification';
          }
        }
      }

      return {
        applicationId: appRow.id,
        userId: userRow.id,
        docType: tpl.docType,
        label: tpl.label,
        isRequired,
        fileName,
        mimeType,
        fileSize,
        fileData,
        status: docStatus,
        reviewReason,
        reviewedBy,
        reviewedAt,
        uploadedAt,
      };
    });

    await db.insert(documents).values(docValues);

    if (['confirmed', 'onboarding_in_progress', 'onboarding_completed'].includes(item.status)) {
      const templates = buildOnboardingChecklist(item.firstCourse.department);
      await db.insert(onboardingTasks).values(
        templates.map((t, idx) => ({
          applicationId: appRow.id,
          department: item.firstCourse.department,
          category: t.category,
          title: t.title,
          description: t.description,
          dueLabel: t.dueLabel,
          isCompleted: idx < item.completedTasksCount,
          completedAt: idx < item.completedTasksCount ? new Date() : null,
          sortOrder: idx + 1,
        })),
      );
    }
  }

  await db.insert(announcements).values([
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
  ]);

  await db.insert(auditLogs).values([
    {
      actorUid: 'system-init',
      actorEmail: 'admissions@onboardedu.edu',
      actorRole: 'admin',
      action: 'SESSION_OPENED',
      entityType: 'admission_session',
      entityId: activeSession.code,
      details: 'Opened 2027–28 Academic Cycle with 28 active B.Tech engineering branches.',
    },
    {
      actorUid: 'system-init',
      actorEmail: 'admissions@onboardedu.edu',
      actorRole: 'admin',
      action: 'DOC_VERIFIED',
      entityType: 'application',
      entityId: 'OED-2027-1041',
      details: 'Verified all mandatory documents for Ananya Sharma.',
    },
    {
      actorUid: 'system-init',
      actorEmail: 'admissions@onboardedu.edu',
      actorRole: 'admin',
      action: 'OFFER_ISSUED',
      entityType: 'application',
      entityId: 'OED-2027-1042',
      details: 'Issued admission offer to Rohan Verma for Electronics and Communication Engineering (ECE).',
    },
  ]);
}
