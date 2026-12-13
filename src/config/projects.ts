// Types
export type ProjectItemType = {
  name: string
  description: string
  link: { href: string; label: string }
  tags: string[]
  image: string
  alt: string
  platform: string
  focus: string
  shortName: string
  notes: string[]
}

export type ActivityItemType = {
  name: string
  description: string
  date: string
  location: string
  link?: string
}

// Awards
export const awardsHeadLine = "Awards & Honors"
export const awardsIntro = "Recognition for academic and professional achievements."

export const awards: Array<ActivityItemType> = [
  {
    name: 'Member, Phi Beta Kappa (Gamma of Illinois)',
    description: 'Elected to the Gamma of Illinois chapter of Phi Beta Kappa.',
    date: '2026',
    location: 'Champaign, IL',
  },
  {
    name: 'Apple Swift Student Challenge Winner',
    description: 'Selected for Lumbera, an iPad app I independently built for practicing lumbar puncture without a headset; invited to WWDC 2026.',
    date: '2026',
    location: 'Cupertino, CA',
  },
  {
    name: "Best Demo (People's Choice), ACM CSCW 2026",
    description: 'Co-author of SpatialTutorX, a demonstration of shared AI facilitation for collaborative procedural learning in mixed reality.',
    date: '2026',
    location: 'ACM CSCW 2026',
  },
  {
    name: 'Best Paper Honorable Mention, IEEE AIxVR 2026',
    description: 'Co-author of SpatialTutor, an object-aware mixed reality system for procedural medical skills training with AI-driven support.',
    date: '2026',
    location: 'IEEE AIxVR 2026',
  },
  {
    name: 'Franz Hohn and J.P. Nash Scholarship',
    description: 'This award was established in 1997 by the late Gene Golub (BS Math \'53, MA Stats \'54, PhD Math \'59, Hon. DSc \'91), the Fletcher Jones Professor of CS at Stanford University. Golub established this scholarship in honor of two Illinois professors who influenced his life: Franz Hohn and John Purcell “Jack” Nash, pioneers in the field of applied and computational mathematics.',
    date: 'Fall 2025 and Spring 2026',
    location: 'Champaign, IL',
  },
  {
    name: "Dean's List",
    description: 'Every semester, Fall 2023 - Spring 2026.',
    date: '2023-2026',
    location: 'Champaign, IL',
  },
  {
    name: 'USACO Gold Division',
    description: 'The USACO holds web-based algorithmic programming contests during the academic year, usually four total, from December through early spring, one per month.',
    date: '2021',
    location: 'US',
  },
]

// Research & Projects
export const projectHeadLine = "Projects"
export const projectIntro = "Technical projects I've worked on."

export const projects: Array<ProjectItemType> = [
  {
    name: 'Lumbar Puncture Virtual Trainer',
    shortName: 'Trainer',
    platform: 'Apple Vision Pro',
    focus: 'Medical training',
    description: 'I built a mixed reality trainer that lets medical students practice lumbar punctures on a physical model. They can follow a 3D demonstration and ask the AI tutor questions without looking away from their hands.',
    notes: [
      'I paired hand tracking with animations anchored to the training model so students could follow each movement in place.',
      'I moved voice processing from AWS to a local server and handled replies asynchronously. The tutor could then answer a spoken question in under three seconds.',
      'When should the tutor step in? I analyzed how learners reacted when it offered advice unprompted. We published the results at CHI 2026.',
    ],
    link: { href: 'https://youtu.be/5bFLbc3EMJY', label: 'Watch demo' },
    tags: ['visionOS', 'Xcode', 'AWS', 'Hand tracking'],
    image: '/images/icon/lumbar-trainer.webp',
    alt: 'A virtual hand demonstrates a step on a training model beside a floating AI tutor window.',
  },
  {
    name: 'Virtual Pet',
    shortName: 'Virtual Pet',
    platform: 'Meta Quest 3',
    focus: 'Virtual companionship',
    description: 'What would it feel like to talk to a dog in your living room and hear it answer? This mixed reality companion pairs a virtual pet with a large language model.',
    notes: [
      'The companion shares the user’s physical space. Its behavior changes as the user speaks, gives commands or interacts with it.',
      'The project explores how the pet’s conversational style affects the way people relate to it.',
    ],
    link: { href: 'https://www.youtube.com/watch?v=HwGdsb7OvtI', label: 'Watch demo' },
    tags: ['Unity', 'Mixed reality', 'Large language models'],
    image: '/images/icon/Virtual_Pet.jpg',
    alt: 'A diagram of the interactions between a user and Forbes, a virtual dog.',
  },
  {
    name: 'Empathy VR',
    shortName: 'Empathy VR',
    platform: 'Meta Quest 3',
    focus: 'De-escalation training',
    description: 'Officers at the Police Training Institute can practice listening and responding to someone in distress in this virtual reality simulation.',
    notes: [
      'On a residential street, the officer meets a virtual person whose dialogue and facial expressions change as the conversation unfolds.',
      'The simulation was developed with psychologists and trainers in Unreal Engine 5.',
    ],
    link: { href: 'https://youtu.be/k70PPH1M1C4', label: 'Watch demo' },
    tags: ['Unreal Engine 5', 'Virtual reality', 'Facial animation'],
    image: '/images/icon/empathy-vr.webp',
    alt: 'A virtual person stands on the path in front of a house in Empathy VR.',
  },
]

// Hobbies & Volunteer
export const activitiesHeadLine = "Hobbies & Volunteer"
export const activitiesIntro = "Personal interests and community contributions."

export const activities: Array<ActivityItemType> = [
  {
    name: 'Python Workshop',
    description:
      'Teaching basic Python programming concepts to beginners. Covering variables, control flow, and functions.',
    date: '2024-02-24',
    location: 'Shanghai',
    link: 'https://example.com/python-workshop',
  },
  {
    name: 'AI Ethics Discussion',
    description:
      'A group discussion about the ethical implications of AI development and its impact on society.',
    date: '2024-03-01',
    location: 'Shanghai',
    link: 'https://example.com/ai-ethics',
  },
  {
    name: 'Code Review Session',
    description:
      'Helping students improve their coding skills through peer code review and best practices sharing.',
    date: '2024-03-15',
    location: 'Shanghai',
  },
]
