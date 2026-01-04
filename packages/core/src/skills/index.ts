// Types
export type {
  SkillMetadata,
  SkillLoadLevel,
  Skill,
  SkillDefinitionConfig,
  SkillScript,
  SkillRegistry,
  DiscoverSkillsOptions,
  SkillFrontmatter,
  // L3 types
  ScriptResult,
  ScriptExecutorConfig,
  ResourceContent,
  ScriptExecutor,
  ResourceLoader,
} from './types.js'

export { DEFAULT_SCRIPT_EXECUTOR_CONFIG } from './types.js'

// Skill parsing
export {
  parseSkillMd,
  loadSkillFromDir,
  getSkillResource,
  getAdditionalInstructions,
} from './skill-parser.js'

// Skill registry
export {
  InMemorySkillRegistry,
  createSkillRegistry,
  type ExtendedSkillRegistry,
} from './skill-registry.js'

// Skill discovery
export {
  discoverSkills,
  discoverDefaultSkills,
  findSkill,
  resolveSkillPaths,
} from './discover-skills.js'

// Skill definition
export { defineSkill, skillBuilder, quickSkill } from './define-skill.js'

// Skill loading
export {
  loadSkill,
  loadSkills,
  combineSkillInstructions,
  autoLoadSkills,
} from './load-skill.js'

// Script execution (L3)
export {
  DefaultScriptExecutor,
  createScriptExecutor,
} from './script-executor.js'

// Resource loading (L3)
export {
  DefaultResourceLoader,
  createResourceLoader,
} from './resource-loader.js'
