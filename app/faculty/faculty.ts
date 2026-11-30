export type FacultyMember = {
  id: string;
  name: string;
  affiliation: string;
  // Leave image empty until a portrait is supplied; the page then shows the initials.
  image?: string;
  imagePosition?: string;
  // Wrap book titles in *asterisks* to show them in italics.
  bio: string;
  profileUrl: string;
  photoSource?: string;
  photoCredit?: string;
};

export const faculty: FacultyMember[] = [
  {
    id: "felix-o-murchadha",
    name: "Felix Ó Murchadha",
    affiliation: "University of Galway",
    image: "/faculty/felix-o-murchadha.jpg",
    imagePosition: "50% 35%",
    bio: "Felix Ó Murchadha is Professor of Philosophy at the University of Galway. His work explores phenomenology, selfhood, religion, and nature, drawing on thinkers including Heidegger and Merleau-Ponty. His books include *The Fidelity of Reason: A Phenomenological Metaphysics of Self, Nature and Divinity*, which brings questions of self and world into dialogue with metaphysics and religious experience.",
    profileUrl: "https://research.universityofgalway.ie/en/persons/felix-%C3%B3-murchadha/",
    photoSource: "https://felixomurchadha.com/about-felix-o-murchadha/",
    photoCredit: "Photo: Anne Weadick",
  },
  {
    id: "scott-marratto",
    name: "Scott Marratto",
    affiliation: "Michigan Technological University",
    image: "/faculty/scott-marratto.jpg",
    imagePosition: "50% 50%",
    bio: "Scott Marratto is Associate Professor of Philosophy at Michigan Technological University. His research spans phenomenology, political philosophy, ethics, and the philosophy of science and technology. The author of *The Intercorporeal Self: Merleau-Ponty on Subjectivity*, he explores how subjectivity emerges through bodily movement, expression, and relations with others, alongside the spatial and material conditions of political life.",
    profileUrl: "https://www.mtu.edu/humanities/department/faculty-staff/faculty/marratto/",
    photoSource: "https://www.mtu.edu/humanities/department/faculty-staff/faculty/marratto/",
    photoCredit: "Source: Michigan Tech",
  },
  {
    id: "yukiko-kuwayama",
    name: "Yukiko Kuwayama",
    affiliation: "The University of Tokyo",
    image: "/faculty/yukiko-kuwayama.jpg",
    imagePosition: "50% 35%",
    bio: "Yukiko Kuwayama is Lecturer in the Graduate School of Arts and Sciences at the University of Tokyo. Her research brings the phenomenology of feelings, perception, and atmospheres into conversation with Japanese philosophy. Through her work on the Japanese concept of ki (気), she examines the relationships between language, affective experience, and the worlds we inhabit.",
    profileUrl: "https://utcp.c.u-tokyo.ac.jp/members/data/yukiko_kuwayama/index_en.php",
    photoSource: "https://www.lit.kobe-u.ac.jp/koias/members/",
    photoCredit: "Source: KOIAS, Kobe University",
  },
  {
    id: "jingjing-li",
    name: "Jingjing Li",
    affiliation: "Leiden University",
    image: "/faculty/jingjing-li.jpg",
    imagePosition: "50% 30%",
    bio: "Jingjing Li is University Lecturer (Assistant Professor) in Chinese and Comparative Philosophy at Leiden University. Her research brings East Asian Buddhist philosophy, especially Chinese Yogācāra (“consciousness-only”) thought, into dialogue with phenomenology and feminist philosophy. She is the author of *Comparing Husserl’s Phenomenology and Chinese Yogācāra in a Multicultural World: A Journey Beyond Orientalism*.",
    profileUrl: "https://www.universiteitleiden.nl/en/staffmembers/jingjing-li",
  },
  {
    id: "jason-dockstader",
    name: "Jason Dockstader",
    affiliation: "University College Cork",
    image: "/faculty/jason-dockstader.jpg",
    imagePosition: "50% 50%",
    bio: "Jason Dockstader is Lecturer in Philosophy at University College Cork. His research centres on value theory, metaethics, and Asian philosophy, with interests in political theory and moral psychology. His work on Daoist and Buddhist thought, including studies of Laozi, Guo Xiang, and Madhyamaka, brings comparative philosophical perspectives to questions about value and ethical life.",
    profileUrl: "https://research.ucc.ie/en/persons/jason-dockstader/",
    photoSource: "https://research.ucc.ie/en/persons/jason-dockstader/",
    photoCredit: "Source: University College Cork",
  },
  {
    id: "alessandro-salice",
    name: "Alessandro Salice",
    affiliation: "University College Cork",
    image: "/faculty/alessandro-salice.jpg",
    imagePosition: "50% 50%",
    bio: "Alessandro Salice is Senior Lecturer in Philosophy at University College Cork. He works at the intersection of phenomenology, philosophy of mind, moral psychology, and social philosophy. His research examines collective intentionality, social emotions, self-understanding, and personal and social identity, bringing insights from early phenomenology into dialogue with contemporary philosophy and empirical research.",
    profileUrl: "https://research.ucc.ie/en/persons/alessandro-salice/",
    photoSource: "https://research.ucc.ie/en/persons/alessandro-salice/",
    photoCredit: "Source: University College Cork",
  },
  {
    id: "silvia-ross",
    name: "Silvia Ross",
    affiliation: "University College Cork",
    image: "/faculty/silvia-ross.jpg",
    imagePosition: "50% 40%",
    bio: "Silvia Ross is Professor of Italian at University College Cork. Her research centres on space, place, and identity in literature, particularly twentieth-century writing set in Tuscany, with further work on urban space and the body, landscape, and ecocriticism. She is the author of *Tuscan Spaces: Literary Constructions of Place* and co-founder of the Cross-disciplinary Approaches to Urban Space Network.",
    profileUrl: "https://research.ucc.ie/en/persons/silvia-ross/",
  },
  {
    id: "adam-loughnane",
    name: "Adam Loughnane",
    affiliation: "University College Cork",
    image: "/faculty/adam-loughnane.jpg",
    imagePosition: "50% 0%",
    bio: "Adam Loughnane is Senior Lecturer in Philosophy at University College Cork and Co-Director of the Irish Institute of Japanese Studies. His research connects European and Asian phenomenology and aesthetics, with particular interests in perception, movement, and artistic expression. He is the author of *Nishida and Merleau-Ponty: Artistic Expression as “Motor-Perceptual Faith”* and *Phenomenology of Tea: A Dialogue on Japanese Aesthetics*, and General Editor of the Journal of Aesthetics and Phenomenology.",
    profileUrl: "https://research.ucc.ie/en/persons/adam-loughnane/",
    photoSource: "https://research.ucc.ie/en/persons/adam-loughnane/",
    photoCredit: "Source: University College Cork",
  },
];
