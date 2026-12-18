export const WORLDS = [
  {
    id: "morango",
    name: "Vale dos Morangos",
    icon: "🍓",
    desc: "Prados cor-de-rosa, flores e passagens de nível suaves.",
    length: 5600,
    skyTop: "#ffd6ec",
    skyBottom: "#dff6ff",
    highSkyTop: "#7c5cff",
    highSkyBottom: "#ffb5e8",
    groundColor: "#8ce99a",
    groundDark: "#51cf66",
    accent: "#ff5fa2",
    crossingCount: 7,
    cupcakeDensity: 1.0
  },
  {
    id: "doces",
    name: "Cidade dos Doces",
    icon: "🧁",
    desc: "Nuvens de algodão-doce, arco-íris e muitos cupcakes no ar!",
    length: 6600,
    skyTop: "#ffe3b3",
    skyBottom: "#ffd1eb",
    highSkyTop: "#5f3dc4",
    highSkyBottom: "#ff99c8",
    groundColor: "#ffccd5",
    groundDark: "#ff8fa3",
    accent: "#ff758f",
    crossingCount: 9,
    cupcakeDensity: 1.2
  },
  {
    id: "estrelas",
    name: "Céu das Estrelas",
    icon: "🦄",
    desc: "Reino mágico de unicórnios e estrelas cadentes acima das nuvens!",
    length: 7600,
    skyTop: "#d0bfff",
    skyBottom: "#e7c6ff",
    highSkyTop: "#241654",
    highSkyBottom: "#845ec2",
    groundColor: "#b197fc",
    groundDark: "#845ef7",
    accent: "#b197fc",
    crossingCount: 11,
    cupcakeDensity: 1.3
  }
];

export const TRAINS = [
  {
    id: "rosa",
    name: "Estrelinha Rosa",
    icon: "🚂",
    cost: 0,
    body: "#ff6fb5",
    trim: "#ffd166",
    roof: "#c22575",
    trail: ["#ff6fb5", "#ffd166", "#ffffff"],
    desc: "O comboio favorito da Maria!"
  },
  {
    id: "unicornio",
    name: "Expresso Unicórnio",
    icon: "🦄",
    cost: 15,
    body: "#c77dff",
    trim: "#72efdd",
    roof: "#7b2cbf",
    trail: ["#ff70a6", "#ff9770", "#ffd670", "#70d6ff", "#b892ff"],
    desc: "Com chifre dourado e rasto arco-íris."
  },
  {
    id: "sereia",
    name: "Comboio Sereia",
    icon: "🧜‍♀️",
    cost: 35,
    body: "#38d9a9",
    trim: "#ffe066",
    roof: "#0ca678",
    trail: ["#64dfdf", "#80ffdb", "#ffafcc"],
    desc: "Turquesa brilhante com bolhas mágicas."
  },
  {
    id: "galaxia",
    name: "Expresso Galáxia",
    icon: "🌟",
    cost: 60,
    body: "#4c6ef5",
    trim: "#ffd43b",
    roof: "#2b2d42",
    trail: ["#ffd43b", "#74c0fc", "#e599f7"],
    desc: "Brilha com poeira de estrelas!"
  }
];

export const DIFFICULTIES = [
  {
    id: "facil",
    name: "Passeio Mágico",
    icon: "🌸",
    speed: 255,
    hearts: 5,
    fuelDrain: 24,
    crossingScale: 0.88
  },
  {
    id: "normal",
    name: "Aventura da Maria",
    icon: "🌟",
    speed: 315,
    hearts: 4,
    fuelDrain: 30,
    crossingScale: 1.0
  },
  {
    id: "turbo",
    name: "Turbo Estrela",
    icon: "🚀",
    speed: 375,
    hearts: 3,
    fuelDrain: 34,
    crossingScale: 1.08
  }
];

export const VH = 540;
export const GROUND_Y = 445;
export const CLOUD_LINE_Y = 235;

export function buildWorldEntities(world, difficulty) {
  const crossings = [];
  const cupcakes = [];
  const stars = [];
  const clouds = [];
  const rainbows = [];
  const butterflies = [];

  const usableStart = 520;
  const usableEnd = world.length - 420;
  const span = usableEnd - usableStart;

  // Passagens de nível bem espaçadas para ser justo e divertido
  const step = span / world.crossingCount;
  for (let i = 0; i < world.crossingCount; i++) {
    const x = usableStart + step * i + (i % 2 === 0 ? 40 : 95);
    crossings.push({
      x,
      width: 44 * difficulty.crossingScale,
      height: 62 * difficulty.crossingScale,
      cleared: false,
      hit: false
    });

    // Cupcake convidativo logo após ou antes da passagem de nível para incentivar o salto + voo!
    cupcakes.push({
      x: x + 130,
      y: 300 - (i % 2) * 35,
      r: 20,
      golden: false,
      collected: false,
      bobOffset: i * 0.9
    });
  }

  // Cupcakes e arcos no céu e acima das nuvens!
  const skySections = Math.floor(world.length / 320);
  for (let i = 1; i < skySections - 1; i++) {
    const baseX = i * 320 + 80;
    const isHigh = i % 2 === 0;
    const cy = isHigh ? 115 + (i % 3) * 28 : 225 + (i % 3) * 24;

    if (Math.random() < 0.72 * world.cupcakeDensity) {
      cupcakes.push({
        x: baseX,
        y: cy,
        r: isHigh ? 22 : 19,
        golden: isHigh && i % 4 === 0,
        collected: false,
        bobOffset: i * 1.1
      });
    }

    // Arcos de estrelas acima das nuvens e no nível médio
    for (let s = 0; s < 3; s++) {
      stars.push({
        x: baseX - 50 + s * 52,
        y: isHigh ? 95 + Math.sin(s * 1.1) * 22 : 280 - s * 22,
        r: 13,
        collected: false,
        bobOffset: i + s * 0.6
      });
    }

    // Nuvens fofinhas onde o comboio pode pousar no céu
    if (i % 2 === 1) {
      clouds.push({
        x: baseX - 30,
        y: 252 + (i % 3) * 16,
        w: 135,
        h: 34
      });
    }

    // Arcos-íris Turbo raros e especiais!
    if (i % 5 === 2) {
      rainbows.push({
        x: baseX + 120,
        y: 135,
        r: 34,
        collected: false
      });
    }

    // Borboletas amigáveis para dar vida ao mundo
    butterflies.push({
      x: baseX + 40,
      y: 150 + (i % 4) * 55,
      color: ["#ff70a6", "#ffd166", "#72efdd", "#c77dff"][i % 4],
      phase: i * 1.7
    });
  }

  return { crossings, cupcakes, stars, clouds, rainbows, butterflies };
}
