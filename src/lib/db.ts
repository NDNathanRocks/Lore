import Dexie, { type EntityTable } from 'dexie'
import type {
  Card,
  ChatMessage,
  Fact,
  PracticeLog,
  PrepSheet,
  Profile,
  Reflection,
  Story,
} from './types'

export class LoreDB extends Dexie {
  profile!: EntityTable<Profile, 'id'>
  facts!: EntityTable<Fact, 'id'>
  stories!: EntityTable<Story, 'id'>
  messages!: EntityTable<ChatMessage, 'id'>
  cards!: EntityTable<Card, 'id'>
  reflections!: EntityTable<Reflection, 'id'>
  practice!: EntityTable<PracticeLog, 'id'>
  preps!: EntityTable<PrepSheet, 'id'>

  constructor(name = 'lore') {
    super(name)
    this.version(1).stores({
      profile: 'id',
      facts: 'id, kind, createdAt',
      stories: 'id, createdAt, updatedAt, status',
      messages: 'id, createdAt',
      cards: 'id, storyId, due',
      reflections: 'id, day, createdAt',
      practice: 'id, kind, createdAt',
      preps: 'id, createdAt',
    })
  }
}

export const db = new LoreDB()

export const uid = () =>
  (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`)

export const TABLES = [
  'profile',
  'facts',
  'stories',
  'messages',
  'cards',
  'reflections',
  'practice',
  'preps',
] as const
