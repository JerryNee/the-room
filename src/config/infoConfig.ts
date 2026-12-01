export * from './projects'
export * from './education'
export * from './career'

// personal info
export const name = 'Jianwei Ni'
export const headline = 'Computer Science & Statistics @ UIUC'
export const introduction =
  "I'm passionate about building impactful experiences with cutting-edge tech. Currently exploring Mixed Reality (MR) and Generative AI to create intuitive, user-centered products. I enjoy solving hard problems with a detail-oriented mindset and a clear sense of priority."
export const email = 'nijianweijerry@gmail.com'
export const githubUsername = 'JerryNee'

// about page
export const aboutMeHeadline = 'Who Are You and Why Should I Care?'
export const aboutParagraphs = [
  "I'm passionate about building impactful experiences with cutting-edge tech.", 
  "Currently exploring Mixed Reality (MR) and Generative AI to create intuitive, user-centered products.",
  "I enjoy solving hard problems with a detail-oriented mindset and a clear sense of priority.",
]

// publications
export const publications = [
  {
    authors: 'Wang, D., Song, W., Ni, J., Zheng, Q., Zhou, Y., Liang, K., Yao, M., Cao, C.',
    year: 2026,
    title: 'Should the AI Speak First? Evaluating Proactive vs. Reactive Facilitation in Mixed-Reality Medical Training',
    venue: "Proceedings of the 2026 CHI Conference on Human Factors in Computing Systems (CHI '26), Article 1631"
  },
  {
    authors: 'Wang, D., Ni, J., Zhou, Y., Ding, W., Song, W., Jamison, S., Yao, M., Cao, C.',
    year: 2026,
    title: 'SpatialTutor: Object-Aware Mixed Reality Training for Procedural Medical Skills Training with AI-Driven Support',
    venue: '2026 IEEE International Conference on Artificial Intelligence and eXtended and Virtual Reality (AIxVR), pp. 57-66. Best Paper Honorable Mention'
  },
  {
    authors: 'Wang, D., Ni, J., Zheng, Q., Jamison, S., Yao, M.',
    year: 2026,
    title: 'SpatialTutorX: Exploring Shared AI Facilitation for Collaborative Procedural Learning in Mixed Reality',
    venue: "Companion of the 2026 Computer-Supported Cooperative Work and Social Computing (CSCW Companion '26), pp. 546-548. Demonstration. Best Demo (People's Choice)"
  },
  {
    authors: 'Wang, D., Jin, Q., Zheng, Q., Ni, J., Huang, Y., Yao, M.',
    year: 2026,
    title: 'Learning Together Around One Headset: Comparing Mirrored Mixed Reality and 2D Video Instruction in Small-Group Medical Training',
    venue: 'Under review, CHI 2027'
  },
  {
    authors: 'Ni, J., Wang, D.',
    year: 2026,
    title: 'VeriJudge: An Executor-Free 4B Constraint Judge from Executable Rules',
    venue: 'Manuscript'
  }
]

export const publicationHeadLine = "Publications"
export const publicationIntro = "Selected academic conference presentations and peer-reviewed papers."


// social links
export type SocialLinkType = {
  name: string
  ariaLabel?: string
  icon: string
  href: string
}

export const socialLinks: Array<SocialLinkType> = [
  {
    name: 'Linkedin',
    icon: 'linkedin',
    href: 'https://www.linkedin.com/in/jianwei-ni-984134139/',
  },
]

// https://simpleicons.org/
export const techIcons = [
  'javascript',
  'java',
  'mysql',
  'nodedotjs',
  'nextdotjs',
  'nginx',
  'vercel',
  'docker',
  'git',
  'github',
  'visualstudiocode',
  'androidstudio',
  'ios',
  'apple',
  'wechat',
  'openai',
  'google',
  'googlecloud',
  'xcode',
  'leetcode',
  'postman',
  'python',
  'blender',
  'nvidia',
  'republicofgamers',
  'r',
  'unrealengine',
  'unity',
]
