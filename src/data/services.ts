/** The six product/service lines, used on the homepage grid and the
 *  /quiosques/ overview page. */
export interface Service {
  image: string;
  title: string;
  href: string;
  text: string;
}

export const services: Service[] = [
  {
    image: '/assets/uploads/elementor/thumbs/quiosques-scaled-qrtrbasfoyxp0ux10k4w753l422cpow7ssn6a7wwho.jpg',
    title: 'Quiosques',
    href: '/quiosques/',
    text: 'Especializados na construção de quiosques com uma gama diversificada de opções de cobertura, incluindo sapê, piaçava, palha Santa Fé e telhas, proporcionando uma fusão perfeita entre tradição, beleza e durabilidade.',
  },
  {
    image: '/assets/uploads/elementor/thumbs/playground-qrtr6d4xta6i2k32txcelvxgu8dzaway4dcekx8b5o.jpg',
    title: 'Playgrounds',
    href: '/playgrounds/',
    text: 'Somos especializados na construção de playgrounds e brinquedos de madeira, combinando a beleza natural e a robustez dos materiais para criar espaços onde a imaginação floresce e a alegria se torna uma constante.',
  },
  {
    image: '/assets/uploads/elementor/thumbs/palhas-de-forracao-qrtr7ihu5zr49ef04f7znlhqz6q4pkv4y21rp3izjw.jpg',
    title: 'Palhas de Forração',
    href: '/palhas-forracao/',
    text: 'Temos vários estilos e texturas de palhas de forração para atender a diferentes preferências estéticas. Seja a sofisticada e clássica palha ou forro de bambu, cada opção adicionará um toque distinto e acolhedor ao seu pergolado.',
  },
  {
    image: '/assets/uploads/elementor/thumbs/espaco-pet-qrtr85zswunabngvb7dnvxk9ttib20gfdacwp0k58c.jpeg',
    title: 'Espaço Pet',
    href: '/espaco-pet/',
    text: 'Acreditamos que a alegria e a diversão devem ser compartilhadas com nossos amigos de quatro patas, onde possam brincar, explorar e socializar em ambientes especialmente projetados para eles.',
  },
  {
    image: '/assets/uploads/elementor/thumbs/decks-qrtr8pqewdeb3go73xwtuakyawt0jnmsg023rtqvlo.jpg',
    title: 'Decks',
    href: '/decks/',
    text: 'Trabalhamos com uma variedade de madeiras nobres para decks escolhidas a dedo, combinando beleza natural com durabilidade excepcional. Cada escolha é feita pensando na longevidade e no apelo estético.',
  },
  {
    image: '/assets/uploads/elementor/thumbs/pergolados-qrtraetx8lpy247g76bkud5wwyfvfzdccegnyt8ad8.jpg',
    title: 'Pergolados',
    href: '/pergolados-madeira/',
    text: 'Especialistas na construção de pergolados em madeira, transformamos seus ambientes externos em espaços incríveis, com estilos, materiais e designs que combinam com a estética única de cada espaço.',
  },
];
