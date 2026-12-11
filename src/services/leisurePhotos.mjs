// Only entries with a verified image response are enabled. Pending assets retain their provenance.
export const LEISURE_PHOTOS = Object.freeze({
  "Visite de Kélonia, observatoire des tortues marines": {
    commune: "Saint-Leu",
    src: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b5/Lepidochelys-olivacea-K%C3%A9lonia-1.JPG/330px-Lepidochelys-olivacea-K%C3%A9lonia-1.JPG",
    source: "https://commons.wikimedia.org/wiki/File:Lepidochelys-olivacea-K%C3%A9lonia-1.JPG",
    author: "Thierry Caro", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    alt: "Tortue olivâtre photographiée à Kélonia", enabled: true,
  },
  "Promenade à l’Anse des Cascades": {
    commune: "Sainte-Rose",
    src: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/57/Cascade-Anse-des-Cascades.JPG/320px-Cascade-Anse-des-Cascades.JPG",
    source: "https://commons.wikimedia.org/wiki/File:Cascade-Anse-des-Cascades.JPG",
    author: "Thierry Caro", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    alt: "Une cascade de l’Anse des Cascades à Sainte-Rose", enabled: false,
  },
  "Découverte du phare de Bel-Air": {
    commune: "Sainte-Suzanne",
    src: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/99/Phare_de_Bel-Air_%C3%A0_Sainte-Suzanne_%28La_R%C3%A9union%29.jpg/330px-Phare_de_Bel-Air_%C3%A0_Sainte-Suzanne_%28La_R%C3%A9union%29.jpg",
    source: "https://commons.wikimedia.org/wiki/File:Phare_de_Bel-Air_%C3%A0_Sainte-Suzanne_(La_R%C3%A9union).jpg",
    author: "Eddy Legros", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    alt: "Phare de Bel-Air à Sainte-Suzanne", enabled: false,
  },
  "Pique-nique et panorama au Cap Méchant": {
    commune: "Saint-Philippe",
    src: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/99/Cap_M%C3%A9chant_drone.jpg/320px-Cap_M%C3%A9chant_drone.jpg",
    source: "https://commons.wikimedia.org/wiki/File:Cap_M%C3%A9chant_drone.jpg",
    author: "Froscha", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    alt: "Vue aérienne du Cap Méchant", enabled: false,
  },
  "Découverte de l’église de Sainte-Anne": {
    commune: "Saint-Benoît",
    src: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fd/Eglise_Sainte-Anne_La_Reunion.jpg/180px-Eglise_Sainte-Anne_La_Reunion.jpg",
    source: "https://commons.wikimedia.org/wiki/File:Eglise_Sainte-Anne_La_Reunion.jpg",
    author: "Damien Boilley", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/",
    alt: "Église de Sainte-Anne à Saint-Benoît", enabled: false,
  },
  "Découverte du Muséum d’histoire naturelle": {
    commune: "Saint-Denis",
    src: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5c/Le_jardin_de_lEtat_et_le_mus%C3%A9um_dhistoire_naturelle_de_Saint-Denis_de_la_R%C3%A9union_%284128767298%29.jpg/320px-Le_jardin_de_lEtat_et_le_mus%C3%A9um_dhistoire_naturelle_de_Saint-Denis_de_la_R%C3%A9union_%284128767298%29.jpg",
    source: "https://commons.wikimedia.org/wiki/File:Le_jardin_de_lEtat_et_le_mus%C3%A9um_dhistoire_naturelle_de_Saint-Denis_de_la_R%C3%A9union_(4128767298).jpg",
    author: "Jean-Pierre Dalbéra", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/",
    alt: "Façade du Muséum dans le Jardin de l’État", enabled: false,
  },
})

export function getLeisurePhoto(deal = {}) {
  if (deal.category !== "leisure") return null
  const photo = Object.prototype.hasOwnProperty.call(LEISURE_PHOTOS, deal.title) ? LEISURE_PHOTOS[deal.title] : null
  return photo?.enabled === true && deal.commune === photo.commune ? photo : null
}
