// career
export type CareerItemType = {
    company: string
    title: string
    image?: string
    logo: string
    start: string
    end: string
  }
  
export const careerList: Array<CareerItemType> = [
    {
      company: 'ID8 Foundation',
      title: 'Software Developer',
      logo: 'labtop',
      start: '2026.6',
      end: 'Present'
    },
    {
      company: 'Carle Illinois College of Medicine',
      title: 'Mixed Reality & AI Developer',
      logo: 'labtop',
      start: '2024.8',
      end: 'Present'
    },
    {
      company: 'Immersive Intelligence Summer Camp at UIUC',
      title: 'Co-founder & Curriculum Lead',
      logo: 'college',
      start: '2025.8',
      end: '2026.3'
    },
    {
      company: 'University of Illinois Urbana-Champaign',
      title: 'Course Assistant, CS 124',
      logo: 'college',
      start: '2024.1',
      end: '2025.5'
    },
    {
      company: 'Atlas Copco Group',
      title: 'Data Analyst Intern',
      logo: 'labtop',
      start: '2024.6',
      end: '2024.8'
    },
    {
      company: 'WVGL',
      title: 'Software Development Intern',
      logo: 'labtop',
      start: '2021.10',
      end: '2022.12'
    }
  ]