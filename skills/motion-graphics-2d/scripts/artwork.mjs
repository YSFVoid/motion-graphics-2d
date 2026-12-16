// Only scene A is rendered. Its saved image may belong to comparison scene B.
export const acceptsArt=({id,group})=>['Performance','Transition','Effects'].includes(group)||
  ['silk-current','tide-passage','sound-rings'].includes(id)
