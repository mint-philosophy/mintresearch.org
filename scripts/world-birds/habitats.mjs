// Original habitat paintings for the MINT Aviary. Each illustrates a setting
// described in the species account; it does not delineate the bird's whole range.
const speciesHabitats = {
  ruftre2:'indian-open-grove', hoopoe:'indian-open-grove', comcuc:'indian-open-grove',
  rorpar:'indian-open-grove', plhpar1:'indian-open-grove', aspfly1:'indian-open-grove',
  indrol2:'indian-open-grove', eursis:'himalayan-conifer-woods', whtkin2:'indian-wetland',
  librol2:'african-savanna', inghor2:'indian-open-grove', maphor1:'asian-evergreen-hill-forest',
  orphor1:'indian-open-grove', narhor1:'asian-evergreen-hill-forest',
  kakapo2:'new-zealand-forest-floor', kea1:'new-zealand-alpine-tussock', nezfal1:'new-zealand-alpine-tussock',
  lammer1:'high-mountain-crags', andcon1:'high-mountain-crags', gyrfal:'high-mountain-crags',
  secret2:'african-savanna', batele1:'african-savanna', hareag1:'neotropical-canopy',
  crseag1:'asian-evergreen-hill-forest', grpeag1:'asian-evergreen-hill-forest',
  redkit1:'european-field-mosaic', stseag:'northern-eurasian-coast', whteag:'northern-eurasian-coast',
  weteag1:'australian-open-woodland', swtkit:'eastern-wooded-swamp',
  bltmac1:'south-american-palm-savanna', cheara1:'tropical-american-river',
  buwmac1:'tropical-american-river',
};

const neotropicalHabitats = {
  rainforest:'neotropical-canopy', woodland:'neotropical-canopy', garden:'neotropical-canopy',
  river:'tropical-american-river', swamp:'tropical-american-river', wetland:'tropical-american-river',
  savanna:'south-american-palm-savanna', dryforest:'south-american-dry-valley', valley:'south-american-dry-valley',
  montane:'neotropical-cloud-forest', cloudforest:'neotropical-cloud-forest',
};

export function habitatFor({code, family, nativeRegion, biome}, fallback) {
  if (speciesHabitats[code]) return speciesHabitats[code];
  if (family === 'macaw' || family === 'toucan') return neotropicalHabitats[biome] || fallback;
  if (family === 'hornbill') {
    if (/Africa|Sahel|Sahara/i.test(nativeRegion)) {
      return ['savanna','dryforest','grassland'].includes(biome) ? 'african-savanna' : 'african-broadleaf-forest';
    }
    return 'asian-evergreen-hill-forest';
  }
  return fallback;
}
