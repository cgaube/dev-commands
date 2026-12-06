import { createListCommand } from './list'
import { createOpenCommand } from './open'
import { createStartCommand } from './start'
import { createWhoamiCommand } from './whoami'

export const commands = [
  createListCommand,
  createOpenCommand,
  createStartCommand,
  createWhoamiCommand,
]
