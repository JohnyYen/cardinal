export interface RuntimeAgentRegistration {
  readonly id: string
  readonly description: string
  readonly instructions: string
}

export interface RuntimeCommandRegistration {
  readonly id: string
  readonly description: string
  readonly template: string
  readonly agentId?: string
}

export interface RuntimeSkillSource {
  readonly id: string
  readonly location: string
}

export interface RuntimeRegistrationPort {
  registerAgent(agent: RuntimeAgentRegistration): void | Promise<void>
  registerCommand(command: RuntimeCommandRegistration): void | Promise<void>
  registerSkillSource(source: RuntimeSkillSource): void | Promise<void>
}
