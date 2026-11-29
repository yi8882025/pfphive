import type { SeoPage } from '../seo-types';

/**
 * Brazilian Portuguese gallery pages. Written for how people in Brazil search
 * ("foto de perfil …", WhatsApp first), not translated from the English map.
 * Same ids as the other locales where the intent matches, so hreflang pairs them.
 */
export const PAGES: SeoPage[] = [
  // ───────────────────────── anime ─────────────────────────
  {
    id: 'anime',
    kind: 'category',
    keyword: 'foto de perfil anime',
    secondary: ['fotos de perfil anime', 'foto de anime para perfil', 'pfp anime', 'icon anime'],
    title: 'Foto de perfil anime – originais e grátis',
    description:
      'Fotos de perfil anime originais e grátis: fofas, dark, chibi, cyberpunk e mangá. Rostos que aparecem bem no círculo do WhatsApp, Instagram e Discord.',
    h1: 'Foto de perfil',
    h1Accent: 'anime',
    anchor: 'Fotos de perfil anime',
    intro: [
      'Desenho anime funciona muito bem como foto de perfil: olhos grandes e traço marcado continuam legíveis mesmo naquele círculo pequenininho da lista de conversas do WhatsApp ou ao lado das mensagens no Discord. Quem passa o olho reconhece você na hora.',
      'Todas as imagens desta página são personagens originais do PFPHive, criados com IA e revisados por uma pessoa antes de entrar no ar. Não são personagens de animes famosos, então é difícil encontrar alguém com a mesma foto que você. Tem estilo pastel e fofo, chibi, cyberpunk com neon, mangá preto e branco e uma linha mais dark — e entram imagens novas toda semana.',
      'Abra qualquer imagem para ver como ela fica como foto de perfil e baixe grátis, sem cadastro e sem marca d’água.',
    ],
    guide: {
      heading: 'Como escolher uma foto de perfil anime que aparece bem',
      items: [
        { title: 'Prefira o rosto em close', text: 'A foto é cortada em círculo. Quanto maior o rosto na imagem, mais ela chama atenção; corpo inteiro some quando fica pequeno.' },
        { title: 'Uma cor de destaque', text: 'Um rosa, um azul ou um neon forte faz a foto aparecer até no modo escuro, que é como a maioria usa o WhatsApp e o Discord.' },
        { title: 'Teste ao lado do seu nome', text: 'Use a prévia para ver o tamanho real ao lado do nome de usuário antes de baixar.' },
      ],
    },
    faq: [
      { q: 'As fotos de perfil anime são grátis mesmo?', a: 'Sim. Todas podem ser baixadas de graça e usadas como sua foto de perfil no WhatsApp, Instagram, TikTok, Discord e outras redes.' },
      { q: 'São personagens de animes conhecidos?', a: 'Não. Todas são personagens originais do PFPHive, feitos no estilo anime, sem usar imagens nem personagens de outras obras.' },
      { q: 'Preciso criar conta para baixar?', a: 'Não. É só abrir a imagem que você gostou e baixar, sem cadastro e sem marca d’água.' },
      { q: 'Dá para criar uma foto anime só minha?', a: 'Dá, no Gerador de foto de perfil com IA. Cada imagem custa 1 crédito, e você ganha 2 créditos grátis ao criar e confirmar sua conta.' },
    ],
    related: ['girl', 'boy', 'cute', 'dark', 'matching', 'whatsapp'],
    chips: [
      { name: 'Feminina', count: 0, link: 'girl' },
      { name: 'Masculina', count: 0, link: 'boy' },
      { name: 'Fofa', count: 0, link: 'cute' },
      { name: 'Dark', count: 0, link: 'dark' },
      { name: 'Chibi', count: 0 },
      { name: 'Cyberpunk', count: 0 },
      { name: 'Mangá', count: 0 },
    ],
    count: 0,
    banners: 0,
    art: 'manga',
  },

  // ───────────────────────── casal ─────────────────────────
  {
    id: 'matching',
    kind: 'category',
    keyword: 'foto de perfil de casal',
    secondary: ['fotos de perfil combinando', 'foto de perfil casal anime', 'foto combinando para casal', 'foto de perfil para amigas combinando'],
    title: 'Foto de perfil de casal – pares para combinar',
    description:
      'Fotos de perfil de casal em pares originais: uma para você, outra para seu par ou melhor amiga. Mesmo estilo e cores, e lado a lado se completam.',
    h1: 'Foto de perfil',
    h1Accent: 'de casal',
    anchor: 'Fotos de perfil de casal',
    intro: [
      'Foto de perfil combinando é aquele detalhe que todo mundo nota: cada um usa a sua, e quando elas aparecem juntas no grupo ou nos stories fica claro que formam um par. Funciona para namorados, para melhores amigas e até para dupla de jogo no Discord.',
      'Aqui cada par nasceu como uma única ilustração dividida ao meio, então as duas metades têm o mesmo fundo, a mesma luz e o mesmo traço. Tem casal chibi, casal anime romântico, versões dark e cyberpunk e pares divertidos com capuz de bichinho.',
      'Abra um par para ver as duas fotos lado a lado e baixe as duas de uma vez — grátis, sem cadastro e sem marca d’água.',
    ],
    guide: {
      heading: 'Dicas para usar fotos de perfil combinando',
      items: [
        { title: 'Combinem o lado', text: 'Em muitos pares os personagens olham um para o outro. Quem fica com a imagem da esquerda e quem fica com a da direita faz diferença.' },
        { title: 'Troquem no mesmo dia', text: 'A graça está em aparecerem juntas. Mudem a foto ao mesmo tempo para os amigos repararem.' },
        { title: 'Pensem no fundo', text: 'Pares com o mesmo fundo de cor forte se reconhecem melhor no círculo pequeno do WhatsApp.' },
      ],
    },
    faq: [
      { q: 'Como baixar as duas fotos do par?', a: 'Abra o par e toque em “Baixar as duas”. Você recebe a foto da esquerda e a da direita, cada uma quadrada e pronta para usar.' },
      { q: 'Serve para amigas, não só para casal?', a: 'Serve. Muitos pares são de amizade ou de dupla de jogo; o que importa é o estilo combinando.' },
      { q: 'Posso usar em qualquer rede?', a: 'Sim. As fotos são quadradas e funcionam no WhatsApp, Instagram, TikTok, Discord e outras redes que cortam a foto em círculo.' },
    ],
    related: ['anime', 'cute', 'girl', 'boy', 'dark', 'whatsapp'],
    chips: [
      { name: 'Anime', count: 0, link: 'anime' },
      { name: 'Fofo', count: 0, link: 'cute' },
      { name: 'Dark', count: 0, link: 'dark' },
      { name: 'Chibi', count: 0 },
      { name: 'Romântico', count: 0 },
      { name: 'Engraçado', count: 0 },
    ],
    count: 0,
    banners: 0,
    art: 'pastel',
  },

  // ───────────────────────── fofa ─────────────────────────
  {
    id: 'cute',
    kind: 'category',
    keyword: 'foto de perfil fofa',
    secondary: ['fotos de perfil fofas', 'foto de perfil fofinha', 'foto de perfil kawaii', 'pfp fofa'],
    title: 'Foto de perfil fofa – kawaii, chibi e pastel',
    description:
      'Fotos de perfil fofas para baixar grátis: chibi, bichinhos, tons pastel e estilo kawaii. Imagens originais que deixam o perfil mais leve.',
    h1: 'Foto de perfil',
    h1Accent: 'fofa',
    anchor: 'Fotos de perfil fofas',
    intro: [
      'Uma foto de perfil fofa deixa a conversa mais leve antes mesmo da primeira mensagem. Bochechas rosadas, olhos brilhantes e cores suaves passam simpatia e combinam com quem gosta de um perfil mais delicado.',
      'Reunimos ilustrações originais no estilo kawaii: personagens chibi de cabeça grande, meninas e meninos com capuz de bichinho, gatinhos e paletas pastel em rosa, lilás e azul-claro. Tudo foi criado com IA e revisado por uma pessoa, e nada copia personagens de outras obras.',
      'Veja a prévia de como a foto fica no círculo do perfil e baixe grátis, sem cadastro e sem marca d’água.',
    ],
    guide: {
      heading: 'Como deixar a foto fofa ainda mais bonita',
      items: [
        { title: 'Fundo claro e limpo', text: 'Fundos pastel lisos destacam o personagem e não brigam com o rosto quando a foto fica pequena.' },
        { title: 'Combine com o nome', text: 'Um nome de usuário fofo, com emoji ou símbolo, completa o visual da foto.' },
        { title: 'Coloque uma borda', text: 'No Criador de foto de perfil você adiciona uma borda rosa ou brilhante em segundos, de graça.' },
      ],
    },
    faq: [
      { q: 'Tem foto de perfil fofa de casal?', a: 'Tem. Na página de fotos de perfil de casal há vários pares chibi e kawaii, um para cada pessoa.' },
      { q: 'Posso usar a foto no WhatsApp?', a: 'Pode. As imagens são quadradas e ficam certinhas no círculo do WhatsApp, do Instagram e do Discord.' },
      { q: 'As imagens têm marca d’água?', a: 'Não. Você baixa a imagem limpa, de graça e sem precisar criar conta.' },
    ],
    related: ['anime', 'cat', 'girl', 'matching', 'aesthetic', 'whatsapp'],
    chips: [
      { name: 'Anime', count: 0, link: 'anime' },
      { name: 'Gatinho', count: 0, link: 'cat' },
      { name: 'Feminina', count: 0, link: 'girl' },
      { name: 'Casal', count: 0, link: 'matching' },
      { name: 'Chibi', count: 0 },
      { name: 'Rosa', count: 0 },
      { name: 'Pastel', count: 0 },
    ],
    count: 0,
    banners: 0,
    art: 'chibi',
  },

  // ───────────────────────── feminina ─────────────────────────
  {
    id: 'girl',
    kind: 'category',
    keyword: 'foto de perfil feminina',
    secondary: ['foto de perfil para menina', 'foto de perfil feminino anime', 'foto de perfil de menina', 'pfp feminina'],
    title: 'Foto de perfil feminina – anime, fofa e aesthetic',
    description:
      'Fotos de perfil femininas em estilo anime, grátis: meninas fofas, aesthetic, dark e cyberpunk. Arte original que fica linda no WhatsApp e no Instagram.',
    h1: 'Foto de perfil',
    h1Accent: 'feminina',
    anchor: 'Fotos de perfil femininas',
    intro: [
      'Quem não quer colocar uma selfie no perfil costuma procurar uma ilustração que tenha a ver com o próprio jeito. Uma personagem anime resolve isso: dá para escolher pelo estilo, pela cor do cabelo ou pelo clima — delicado, misterioso, divertido.',
      'Nesta coleção estão personagens femininas originais do PFPHive: meninas em tons pastel, visuais aesthetic com flores e luz suave, versões dark de cabelo preto e olhar sério, e garotas cyberpunk com neon. Cada imagem foi criada com IA e revisada por uma pessoa antes de ser publicada.',
      'Abra a foto para ver como ela fica no círculo do perfil e baixe grátis, sem cadastro e sem marca d’água.',
    ],
    guide: {
      heading: 'Como escolher uma foto de perfil feminina',
      items: [
        { title: 'Escolha pelo clima', text: 'Fofa para um perfil leve, aesthetic para um visual mais elegante, dark para algo misterioso. O clima diz muito antes do nome.' },
        { title: 'Cor que combina com você', text: 'Repetir a cor da foto no tema do celular ou nos destaques do Instagram deixa o perfil mais harmônico.' },
        { title: 'Rosto bem visível', text: 'Prefira imagens em que o rosto ocupa boa parte do quadro; no círculo pequeno é ele que aparece.' },
      ],
    },
    faq: [
      { q: 'As personagens são de algum anime?', a: 'Não. Todas são personagens originais do PFPHive, então você não vai ver a mesma foto em vários perfis.' },
      { q: 'Tem foto feminina para combinar com amiga?', a: 'Tem. Na página de fotos de perfil de casal há pares de amigas e de casal no mesmo estilo.' },
      { q: 'Dá para criar uma personagem parecida comigo?', a: 'O Gerador de foto de perfil com IA cria uma personagem a partir de uma descrição. Você ganha 2 créditos grátis ao confirmar a conta.' },
    ],
    related: ['anime', 'cute', 'aesthetic', 'dark', 'matching', 'boy'],
    chips: [
      { name: 'Anime', count: 0, link: 'anime' },
      { name: 'Fofa', count: 0, link: 'cute' },
      { name: 'Aesthetic', count: 0, link: 'aesthetic' },
      { name: 'Dark', count: 0, link: 'dark' },
      { name: 'Casal', count: 0, link: 'matching' },
      { name: 'Rosa', count: 0 },
      { name: 'Cyberpunk', count: 0 },
    ],
    count: 0,
    banners: 0,
    art: 'pastel',
  },

  // ───────────────────────── masculina ─────────────────────────
  {
    id: 'boy',
    kind: 'category',
    keyword: 'foto de perfil masculina',
    secondary: ['foto de perfil para menino', 'foto de perfil masculino anime', 'foto de perfil de menino', 'pfp masculina'],
    title: 'Foto de perfil masculina – anime, dark e estilosa',
    description:
      'Fotos de perfil masculinas em estilo anime, grátis: personagens estilosos, dark, cyberpunk e sad boy. Arte original para WhatsApp, Discord e Instagram.',
    h1: 'Foto de perfil',
    h1Accent: 'masculina',
    anchor: 'Fotos de perfil masculinas',
    intro: [
      'Muita gente prefere não usar a própria foto no perfil, principalmente em grupos grandes e servidores de jogo. Um personagem anime passa personalidade sem expor o rosto, e um visual forte ainda faz você ser lembrado no chat.',
      'Aqui estão personagens masculinos originais do PFPHive: caras sérios de jaqueta escura, visuais cyberpunk com neon, estilo sad boy com chuva e luz fria, e versões mais leves e divertidas. Tudo foi criado com IA, revisado por uma pessoa e não copia personagens de nenhuma obra.',
      'Veja como a foto fica no círculo do perfil e baixe grátis, sem cadastro e sem marca d’água.',
    ],
    guide: {
      heading: 'Como escolher uma foto de perfil masculina',
      items: [
        { title: 'Contraste forte', text: 'Fundos escuros com um detalhe em neon aparecem muito bem no modo escuro do Discord e do WhatsApp.' },
        { title: 'Pense no lugar', text: 'Para o grupo da família, algo mais leve; para o servidor de jogo, um visual dark ou cyberpunk.' },
        { title: 'Ajuste a borda', text: 'No Criador de foto de perfil dá para colocar uma borda colorida e salvar no tamanho certo.' },
      ],
    },
    faq: [
      { q: 'Tem foto masculina para combinar com a namorada?', a: 'Tem. Na página de fotos de perfil de casal cada par traz um personagem para cada pessoa, no mesmo estilo.' },
      { q: 'Posso usar no Discord?', a: 'Pode. As imagens são quadradas e funcionam no círculo do Discord, do WhatsApp e do Instagram.' },
      { q: 'Preciso pagar para baixar?', a: 'Não. O download é grátis, sem cadastro e sem marca d’água.' },
    ],
    related: ['anime', 'dark', 'sad', 'discord', 'matching', 'girl'],
    chips: [
      { name: 'Anime', count: 0, link: 'anime' },
      { name: 'Dark', count: 0, link: 'dark' },
      { name: 'Triste', count: 0, link: 'sad' },
      { name: 'Discord', count: 0, link: 'discord' },
      { name: 'Casal', count: 0, link: 'matching' },
      { name: 'Cyberpunk', count: 0 },
      { name: 'Estiloso', count: 0 },
    ],
    count: 0,
    banners: 0,
    art: 'cyberpunk',
  },

  // ───────────────────────── gato ─────────────────────────
  {
    id: 'cat',
    kind: 'category',
    keyword: 'foto de perfil de gato',
    secondary: ['foto de perfil gatinho', 'foto de perfil gato anime', 'foto de perfil de gato fofo', 'pfp gato'],
    title: 'Foto de perfil de gato – gatinhos anime grátis',
    description:
      'Fotos de perfil de gato em estilo anime: gatinhos fofos, gatos pretos misteriosos e orelhinhas de gato. Arte original, grátis e sem marca d’água.',
    h1: 'Foto de perfil',
    h1Accent: 'de gato',
    anchor: 'Fotos de perfil de gato',
    intro: [
      'Gato é um dos temas mais procurados para foto de perfil, e não é à toa: um gatinho fofo deixa o perfil simpático, e um gato preto de olhos brilhantes dá um toque misterioso. Em ilustração, o bichinho fica ainda mais expressivo no círculo pequeno.',
      'Juntamos gatinhos desenhados no estilo anime e chibi, gatos pretos em cenários dark e personagens com orelhinha de gato. Todas as imagens são originais do PFPHive, feitas com IA e revisadas por uma pessoa.',
      'Abra a imagem para ver a prévia no formato de perfil e baixe grátis, sem cadastro e sem marca d’água.',
    ],
    guide: {
      heading: 'Dicas para foto de perfil de gato',
      items: [
        { title: 'Olhos em destaque', text: 'Os olhos do gato são o que mais chama atenção. Escolha imagens em que eles fiquem no centro do círculo.' },
        { title: 'Gato preto no fundo claro', text: 'Gato escuro some em fundo escuro. Um fundo com cor ajuda a foto a aparecer no modo escuro.' },
        { title: 'Faça par com alguém', text: 'Gatinhos de cores diferentes, um para cada pessoa, rendem uma dupla combinando bem divertida.' },
      ],
    },
    faq: [
      { q: 'Tem foto de perfil de gato preto?', a: 'Tem. Use o filtro de cor ou veja a página de fotos de perfil dark para encontrar gatos pretos.' },
      { q: 'Os gatos são fotos reais?', a: 'Não. São ilustrações originais no estilo anime, feitas para ficarem bonitas como foto de perfil.' },
      { q: 'Posso usar no WhatsApp e no Instagram?', a: 'Pode. Todas as imagens são quadradas e gratuitas para usar no seu perfil pessoal.' },
    ],
    related: ['cute', 'anime', 'dark', 'aesthetic', 'whatsapp', 'girl'],
    chips: [
      { name: 'Fofo', count: 0, link: 'cute' },
      { name: 'Anime', count: 0, link: 'anime' },
      { name: 'Dark', count: 0, link: 'dark' },
      { name: 'Aesthetic', count: 0, link: 'aesthetic' },
      { name: 'Gato preto', count: 0 },
      { name: 'Chibi', count: 0 },
    ],
    count: 0,
    banners: 0,
    art: 'chibi',
  },

  // ───────────────────────── dark ─────────────────────────
  {
    id: 'dark',
    kind: 'category',
    keyword: 'foto de perfil dark',
    secondary: ['foto de perfil sombria', 'foto de perfil dark anime', 'foto de perfil gótica', 'pfp dark'],
    title: 'Foto de perfil dark – anime sombrio e gótico',
    description:
      'Fotos de perfil dark em estilo anime: personagens góticos, olhar sério e preto com neon. Arte original e grátis, perfeita para o modo escuro.',
    h1: 'Foto de perfil',
    h1Accent: 'dark',
    anchor: 'Fotos de perfil dark',
    intro: [
      'Uma foto de perfil dark passa mistério e personalidade sem dizer nada. Tons pretos e roxos, olhar sério e um detalhe de luz são a combinação certa para quem quer um visual marcante — e ainda ficam ótimos no modo escuro que quase todo mundo usa.',
      'A coleção reúne personagens originais do PFPHive em clima sombrio: estilo gótico, sombras pesadas, cyberpunk noturno com neon e figuras fantásticas como demônios e samurais. Tudo foi criado com IA, revisado por uma pessoa e não copia nenhuma obra.',
      'Veja a prévia no círculo do perfil e baixe grátis, sem cadastro e sem marca d’água.',
    ],
    guide: {
      heading: 'Como fazer uma foto dark aparecer bem',
      items: [
        { title: 'Procure um ponto de luz', text: 'Olhos brilhando, neon ou contorno claro evitam que a foto vire um borrão escuro no círculo pequeno.' },
        { title: 'Combine com o tema', text: 'Fotos dark ficam mais bonitas com tema escuro, papel de parede escuro e um banner no mesmo tom.' },
        { title: 'Borda colorida', text: 'Uma borda roxa ou vermelha no Criador de foto de perfil destaca a imagem na lista de conversas.' },
      ],
    },
    faq: [
      { q: 'Tem banner dark para combinar?', a: 'Tem. Na página de banners para Discord há kits com banner e foto de perfil na mesma paleta escura.' },
      { q: 'As imagens são de algum anime?', a: 'Não. São todas personagens originais do PFPHive em estilo anime.' },
      { q: 'Posso usar em servidor de Discord?', a: 'Pode usar como sua foto de perfil pessoal em qualquer rede, inclusive no Discord.' },
    ],
    related: ['anime', 'boy', 'sad', 'discord', 'aesthetic', 'banners'],
    chips: [
      { name: 'Anime', count: 0, link: 'anime' },
      { name: 'Masculina', count: 0, link: 'boy' },
      { name: 'Triste', count: 0, link: 'sad' },
      { name: 'Discord', count: 0, link: 'discord' },
      { name: 'Gótico', count: 0 },
      { name: 'Roxo', count: 0 },
      { name: 'Preto', count: 0 },
    ],
    count: 0,
    banners: 0,
    art: 'cyberpunk',
  },

  // ───────────────────────── triste ─────────────────────────
  {
    id: 'sad',
    kind: 'category',
    keyword: 'foto de perfil triste',
    secondary: ['foto de perfil sad', 'foto de perfil triste anime', 'foto de perfil deprê', 'sad pfp'],
    title: 'Foto de perfil triste – anime sad e melancólico',
    description:
      'Fotos de perfil tristes em estilo anime: chuva, olhar distante e cores frias. Ilustrações originais para baixar grátis quando a vibe é sad.',
    h1: 'Foto de perfil',
    h1Accent: 'triste',
    anchor: 'Fotos de perfil tristes',
    intro: [
      'Tem dias em que a foto de perfil fala mais do que qualquer status. Uma ilustração sad — chuva na janela, olhar distante, luz azulada — mostra o clima sem precisar de explicação e combina com quem gosta de um perfil mais introspectivo.',
      'Aqui estão personagens originais do PFPHive em clima melancólico: sad boys e sad girls, cenas de chuva, tons frios e um pouco de estética lo-fi. Cada imagem foi criada com IA e revisada por uma pessoa.',
      'Abra a foto para ver como ela fica no perfil e baixe grátis, sem cadastro e sem marca d’água.',
    ],
    guide: {
      heading: 'Como escolher uma foto de perfil sad',
      items: [
        { title: 'Cores frias', text: 'Azul, cinza e lilás passam melancolia sem deixar a foto pesada demais.' },
        { title: 'Detalhe que conta a história', text: 'Chuva, lágrima ou fone de ouvido deixam o clima claro mesmo no círculo pequeno.' },
        { title: 'Par para dois', text: 'Há pares tristes que combinam: um bom jeito de mostrar que vocês estão na mesma vibe.' },
      ],
    },
    faq: [
      { q: 'Tem foto triste de casal?', a: 'Tem. Alguns pares da página de fotos de perfil de casal têm clima sad, com um personagem para cada pessoa.' },
      { q: 'Posso usar no WhatsApp?', a: 'Pode. As imagens são quadradas e funcionam bem no círculo do WhatsApp e de outras redes.' },
      { q: 'As fotos são grátis?', a: 'Sim, o download é grátis, sem cadastro e sem marca d’água.' },
    ],
    related: ['dark', 'boy', 'girl', 'aesthetic', 'anime', 'matching'],
    chips: [
      { name: 'Dark', count: 0, link: 'dark' },
      { name: 'Masculina', count: 0, link: 'boy' },
      { name: 'Feminina', count: 0, link: 'girl' },
      { name: 'Aesthetic', count: 0, link: 'aesthetic' },
      { name: 'Chuva', count: 0 },
      { name: 'Azul', count: 0 },
    ],
    count: 0,
    banners: 0,
    art: 'retro',
  },

  // ───────────────────────── aesthetic ─────────────────────────
  {
    id: 'aesthetic',
    kind: 'category',
    keyword: 'foto de perfil aesthetic',
    secondary: ['foto de perfil estética', 'foto de perfil aesthetic anime', 'foto de perfil tumblr', 'pfp aesthetic'],
    title: 'Foto de perfil aesthetic – anime com estilo',
    description:
      'Fotos de perfil aesthetic em estilo anime: luz suave, flores e tons pastel. Ilustrações originais e grátis para deixar o perfil e o feed mais bonitos.',
    h1: 'Foto de perfil',
    h1Accent: 'aesthetic',
    anchor: 'Fotos de perfil aesthetic',
    intro: [
      'Foto de perfil aesthetic é aquela que parece ter sido escolhida com cuidado: cores harmônicas, luz suave e um clima bonito, que combina com o feed do Instagram e com os destaques. É menos sobre o personagem e mais sobre a atmosfera.',
      'Selecionamos ilustrações originais do PFPHive com essa pegada: flores e pôr do sol, tons pastel, cenas tranquilas e personagens com expressão serena. Tudo foi criado com IA e revisado por uma pessoa antes de entrar na galeria.',
      'Veja a prévia de como a foto fica no círculo do perfil e baixe grátis, sem cadastro e sem marca d’água.',
    ],
    guide: {
      heading: 'Como montar um perfil aesthetic',
      items: [
        { title: 'Uma paleta só', text: 'Escolha a foto pela cor e repita essa paleta nos destaques e nas capas para o perfil ficar harmônico.' },
        { title: 'Menos é mais', text: 'Fundos simples e poucos elementos ficam mais elegantes no tamanho pequeno.' },
        { title: 'Combine com o banner', text: 'Os kits de perfil trazem banner e foto na mesma paleta, prontos para usar juntos.' },
      ],
    },
    faq: [
      { q: 'O que é uma foto de perfil aesthetic?', a: 'É uma imagem escolhida pelo visual: cores harmônicas, luz suave e um clima bonito, que deixa o perfil com cara de feed organizado.' },
      { q: 'Funciona no Instagram?', a: 'Funciona. As imagens são quadradas e ficam bem no círculo do Instagram, do TikTok e do WhatsApp.' },
      { q: 'Tem marca d’água?', a: 'Não. O download é grátis e a imagem vem limpa.' },
    ],
    related: ['girl', 'cute', 'anime', 'sad', 'cat', 'banners'],
    chips: [
      { name: 'Feminina', count: 0, link: 'girl' },
      { name: 'Fofa', count: 0, link: 'cute' },
      { name: 'Anime', count: 0, link: 'anime' },
      { name: 'Triste', count: 0, link: 'sad' },
      { name: 'Pastel', count: 0 },
      { name: 'Flores', count: 0 },
    ],
    count: 0,
    banners: 0,
    art: 'pastel',
  },

  // ───────────────────────── WhatsApp ─────────────────────────
  {
    id: 'whatsapp',
    kind: 'category',
    keyword: 'foto de perfil para whatsapp',
    secondary: ['foto para perfil do whatsapp', 'foto de perfil whatsapp anime', 'imagem para perfil whatsapp', 'foto de perfil zap'],
    title: 'Foto de perfil para WhatsApp – no tamanho certo',
    description:
      'Fotos de perfil para WhatsApp em estilo anime, quadradas e pensadas para o círculo pequeno das conversas. Fofas, dark, casal e mais — grátis.',
    h1: 'Foto de perfil para',
    h1Accent: 'WhatsApp',
    anchor: 'Fotos de perfil para WhatsApp',
    intro: [
      'No WhatsApp a foto de perfil aparece minúscula: um círculo na lista de conversas, nos grupos e nas notificações. Por isso uma ilustração com rosto grande e cores definidas costuma funcionar melhor do que uma foto com muitos detalhes.',
      'Esta página junta as imagens do PFPHive que mais se destacam nesse tamanho: personagens anime em close, gatinhos, pares de casal e visuais dark com contraste forte. Todas são originais, criadas com IA e revisadas por uma pessoa.',
      'Abra a imagem para ver a prévia no círculo, baixe grátis e coloque no WhatsApp em Configurações → Perfil → foto. Sem cadastro e sem marca d’água.',
    ],
    guide: {
      heading: 'Como colocar a foto certinha no WhatsApp',
      items: [
        { title: 'Use imagem quadrada', text: 'O WhatsApp corta a foto em círculo. Uma imagem quadrada com o rosto no meio não perde nada no corte.' },
        { title: 'Ajuste o zoom', text: 'Ao escolher a foto, o WhatsApp deixa mover e ampliar. Centralize o rosto antes de confirmar.' },
        { title: 'Pense na privacidade', text: 'Uma ilustração no lugar da sua foto real é um jeito simples de proteger sua imagem em grupos grandes.' },
      ],
    },
    faq: [
      { q: 'Qual o tamanho ideal da foto de perfil do WhatsApp?', a: 'Qualquer imagem quadrada funciona. Nossas fotos vêm em formato quadrado e com o rosto centralizado para o corte em círculo.' },
      { q: 'A foto perde qualidade no WhatsApp?', a: 'O WhatsApp comprime as imagens, mas ilustrações com traço limpo como as daqui continuam nítidas.' },
      { q: 'Tem foto combinando para usar com outra pessoa?', a: 'Tem. Veja a página de fotos de perfil de casal: cada par traz uma imagem para cada pessoa.' },
    ],
    related: ['anime', 'cute', 'matching', 'girl', 'boy', 'cat'],
    chips: [
      { name: 'Anime', count: 0, link: 'anime' },
      { name: 'Fofa', count: 0, link: 'cute' },
      { name: 'Casal', count: 0, link: 'matching' },
      { name: 'Feminina', count: 0, link: 'girl' },
      { name: 'Masculina', count: 0, link: 'boy' },
      { name: 'Gato', count: 0, link: 'cat' },
      { name: 'Dark', count: 0, link: 'dark' },
    ],
    count: 0,
    banners: 0,
    art: 'hero',
  },

  // ───────────────────────── Discord ─────────────────────────
  {
    id: 'discord',
    kind: 'category',
    keyword: 'foto de perfil para discord',
    secondary: ['pfp discord', 'foto de perfil discord anime', 'avatar para discord', 'icon discord'],
    title: 'Foto de perfil para Discord – pfp anime grátis',
    description:
      'Fotos de perfil para Discord em estilo anime: cyberpunk, dark, chibi e aesthetic, feitas para o círculo e o modo escuro. Baixe grátis no tamanho certo.',
    h1: 'Foto de perfil para',
    h1Accent: 'Discord',
    anchor: 'Fotos de perfil para Discord',
    intro: [
      'No Discord a foto de perfil é cortada em círculo, aparece pequena ao lado de cada mensagem e ainda ganha o indicador de status no canto inferior direito. Quase todo mundo usa o tema escuro, então ilustrações com traço marcado e um pouco de cor aparecem muito melhor do que fotos comuns.',
      'Aqui estão personagens originais do PFPHive que funcionam bem nesse cenário: cyberpunk com neon, visuais dark, chibis fofos e ilustrações aesthetic. Tudo foi criado com IA, revisado por uma pessoa e é difícil encontrar alguém no servidor com a mesma foto.',
      'Veja a prévia de como a foto fica no perfil do Discord e baixe grátis, no tamanho para Discord ou no original.',
    ],
    guide: {
      heading: 'Como escolher uma foto que aparece bem no Discord',
      items: [
        { title: 'Rosto dentro do círculo', text: 'Os cantos são cortados. Escolha imagens em que o rosto e os detalhes importantes fiquem no centro.' },
        { title: 'Deixe o canto livre', text: 'O ponto de status cobre o canto inferior direito; evite imagens com detalhes importantes ali.' },
        { title: 'Teste no modo escuro', text: 'Um ponto de luz ou cor neon faz a foto se destacar no fundo escuro do Discord.' },
      ],
    },
    faq: [
      { q: 'Qual tamanho baixar para o Discord?', a: 'Qualquer imagem quadrada funciona. Ao baixar, escolha o tamanho para Discord para receber o arquivo pronto para o círculo do perfil.' },
      { q: 'Tem banner para o perfil do Discord?', a: 'Tem. Veja a página de banners para Discord. Para usar um banner de perfil personalizado é preciso ter Discord Nitro.' },
      { q: 'Dá para colocar uma borda brilhante?', a: 'Dá. No Criador de foto de perfil grátis você recorta em círculo, coloca uma borda neon e salva no tamanho do Discord.' },
    ],
    related: ['anime', 'dark', 'boy', 'aesthetic', 'banners', 'matching'],
    chips: [
      { name: 'Anime', count: 0, link: 'anime' },
      { name: 'Dark', count: 0, link: 'dark' },
      { name: 'Masculina', count: 0, link: 'boy' },
      { name: 'Aesthetic', count: 0, link: 'aesthetic' },
      { name: 'Fofa', count: 0, link: 'cute' },
      { name: 'Cyberpunk', count: 0 },
      { name: 'Neon', count: 0 },
    ],
    count: 0,
    banners: 0,
    art: 'cyberpunk',
  },

  // ───────────────────────── banners ─────────────────────────
  {
    id: 'banners',
    kind: 'banners',
    keyword: 'banner para discord',
    secondary: ['banner discord anime', 'banner de perfil discord', 'banner aesthetic discord', 'kit foto de perfil e banner'],
    title: 'Banner para Discord – banners anime e kits de perfil',
    description:
      'Banners para Discord em estilo anime, com foto de perfil na mesma paleta. Baixe só o banner ou o kit completo, grátis e no tamanho do Discord.',
    h1: 'Banner para',
    h1Accent: 'Discord',
    anchor: 'Banners para Discord',
    intro: [
      'O banner é a faixa larga que aparece no topo do seu perfil do Discord quando alguém clica no seu nome. Combinado com a foto de perfil, ele transforma um perfil comum em um visual completo.',
      'Cada banner do PFPHive vem com uma foto de perfil escolhida na mesma paleta, formando um kit pronto para usar. Os estilos vão do cyberpunk com neon ao aesthetic suave, e todas as artes são originais, criadas com IA e revisadas por uma pessoa.',
      'Baixe só o banner ou o kit inteiro, grátis e sem marca d’água. Para usar um banner de perfil personalizado no Discord é preciso ter Discord Nitro.',
    ],
    guide: {
      heading: 'Como usar banner e foto de perfil juntos',
      items: [
        { title: 'Mesma paleta', text: 'Banner e foto com as mesmas cores fazem o perfil parecer pensado de propósito.' },
        { title: 'Centro livre', text: 'A foto de perfil cobre parte do banner à esquerda. Banners com o detalhe principal no centro ou à direita funcionam melhor.' },
        { title: 'Tamanho do Discord', text: 'Nossos banners já vêm na proporção do perfil do Discord, então é só subir e salvar.' },
      ],
    },
    faq: [
      { q: 'Preciso de Nitro para usar banner no Discord?', a: 'Para um banner de perfil personalizado, sim. Sem Nitro você ainda pode usar a foto de perfil do kit e escolher a cor do banner.' },
      { q: 'O que vem no kit de perfil?', a: 'Um banner e uma foto de perfil na mesma paleta. Você pode baixar os dois de uma vez.' },
      { q: 'Os banners são grátis?', a: 'Sim. O download é grátis, sem cadastro e sem marca d’água.' },
    ],
    related: ['discord', 'dark', 'anime', 'aesthetic', 'matching', 'boy'],
    chips: [],
    count: 0,
    banners: 0,
    art: 'hero',
  },
];
