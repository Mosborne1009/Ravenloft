import { state } from '../state.ts'
import { saveCampaign } from '../persistence.ts'

export function choosePortrait(k: string) {
  const f = document.createElement('input')
  f.type = 'file'
  f.accept = 'image/*'
  f.onchange = () => {
    const fl = f.files?.[0]
    if (!fl) return
    const rd = new FileReader()
    rd.onload = () => {
      const im = new Image()
      im.onload = () => {
        const z = 96,
          cv = document.createElement('canvas')
        cv.width = cv.height = z
        const m = Math.min(im.width, im.height),
          x = im.width > im.height ? (im.width - m) / 2 : 0,
          y = im.height > im.width ? (im.height - m) * 0.2 : 0
        cv.getContext('2d')?.drawImage(im, x, y, m, m, 0, 0, z, z)
        state.campaign.img = state.campaign.img || {}
        state.campaign.img[k] = cv.toDataURL('image/jpeg', 0.75)
        saveCampaign()
      }
      if (typeof rd.result === 'string') im.src = rd.result
    }
    rd.readAsDataURL(fl)
  }
  f.click()
}

export function removePortrait(k: string) {
  if (state.campaign.img) delete state.campaign.img[k]
  saveCampaign()
}
