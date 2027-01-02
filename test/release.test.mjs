import { it, expect } from 'vitest'
import { releaseConfig } from '../config/release.mjs'

it('rejects unknown targets, missing metadata and crossed Firebase settings', () => {
  expect(() => releaseConfig('staging')).toThrow()
  const preview = releaseConfig('preview')
  const production = releaseConfig('production')
  for (const target of ['preview', 'production']) {
    const correct = target === 'preview' ? preview : production
    const other = target === 'preview' ? production : preview
    for (const key of Object.keys(correct)) {
      expect(() => releaseConfig(target, { ...correct, [key]: undefined })).toThrow()
      if (key !== 'apiKey') expect(() => releaseConfig(target, { ...correct, [key]: other[key] })).toThrow()
    }
  }
})
