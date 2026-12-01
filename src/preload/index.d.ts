import type { SkillForgeBridge } from '@shared/schema/ipc'

declare global {
  interface Window {
    skillforge: SkillForgeBridge
  }
}

export {}
