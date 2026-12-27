import type { PictureStyle } from '../../../../shared/recipe.ts'
import { crystal } from './crystal.ts'
import { flow } from './flow.ts'
import { geometry } from './geometry.ts'
import { landscape } from './landscape.ts'
import type { PictureMaker } from './maker.ts'

export const PICTURE_MAKERS: Record<PictureStyle, PictureMaker> = { flow, landscape, geometry, crystal }
