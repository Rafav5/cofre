/* bens.js — identifica o que é a compra, compara com a faixa de preço comum e decide a forma de pagar (lógica pura, sem internet) */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const K = node ? require('./core.js') : root.Core;
  const T = node ? require('./trofeus.js') : root.Trofeus;
  const M = node ? require('./motor.js') : root.Motor;

  /* id | nome | tipo (d durável, c consumível, e experiência, s serviço) | vida em meses | preço comum de-até (R$, estimativa dez/2026) | termos */
  const DADOS = `
ssd|SSD|d|72|350-1700|ssd,nvme,ssd m2
hd|HD|d|60|300-800|hd,hd externo,disco rigido
ram|Memória RAM|d|84|600-2600|memoria ram,ram,ddr4,ddr5,pente memoria,memoria pc,memoria computador,memoria notebook
gpu|Placa de vídeo|d|60|1300-4500|placa video,gpu,rtx,gtx,radeon,rx
cpu|Processador|d|72|600-2500|processador,ryzen,cpu,intel core,core i5,core i7
mobo|Placa-mãe|d|72|450-1500|placa mae
fonte|Fonte de PC|d|72|200-700|fonte pc,fonte computador,fonte atx,fonte
gabinete|Gabinete|d|84|150-600|gabinete
cooler|Cooler|d|60|60-400|cooler,water cooler,ventoinha,pasta termica
pecapc|Peça de computador|d|60|100-1500|peca computador,peca pc,peca notebook,componente pc,componente computador,upgrade pc,hardware
pc|Computador|d|60|2500-6500|computador,pc gamer,pc,desktop,computador gamer
notebook|Notebook|d|60|2500-6000|notebook,laptop,notebook gamer,chromebook
macbook|MacBook|d|72|6500-13000|macbook
monitor|Monitor|d|72|500-1600|monitor
teclado|Teclado|d|48|70-450|teclado
mouse|Mouse|d|36|40-350|mouse
mousepad|Mousepad|d|24|25-120|mousepad,mouse pad
webcam|Webcam|d|48|90-400|webcam
impressora|Impressora|d|48|400-1300|impressora
roteador|Roteador|d|48|100-500|roteador,repetidor wifi,repetidor
pendrive|Pen drive ou cartão de memória|d|36|30-180|pendrive,pen drive,cartao memoria,microsd,cartao sd
tablet|Tablet|d|48|900-3000|tablet,ipad,kindle
celular|Celular|d|36|1000-3300|celular,smartphone,galaxy,xiaomi,redmi,poco,motorola,samsung
iphone|iPhone|d|48|3500-9000|iphone
capinha|Capinha ou película|d|12|15-80|capinha,capa celular,capa iphone,pelicula
carregador|Carregador ou cabo|d|18|25-200|carregador,cabo,cabo usb,power bank,powerbank,fonte celular,suporte celular,suporte notebook,tripe,adaptador,hub usb,filtro linha,ring light,estabilizador,nobreak
fone|Fone de ouvido|d|24|50-600|fone,fone ouvido,headset,headphone,airpods,earbuds
caixasom|Caixa de som|d|48|100-900|caixa som,jbl,soundbar,alexa,echo dot,microfone,interface audio,caixa jbl,projetor
relogio|Relógio ou smartwatch|d|48|120-1500|relogio,smartwatch,smartband,apple watch
camera|Câmera|d|60|800-5000|camera,gopro,drone
tv|TV|d|84|1200-4000|tv,televisao,televisor,smart tv
videogame|Videogame|d|72|2200-5500|videogame,video game,playstation,ps5,ps4,xbox,nintendo,switch,console
controle|Controle de videogame|d|30|100-500|controle ps5,controle xbox,controle ps4,controle videogame,controle,joystick
jogo|Jogo digital|d|24|30-350|jogo,jogo ps5,jogo xbox,jogo steam,jogo pc,game
geladeira|Geladeira|d|120|1800-5000|geladeira,refrigerador,freezer,frigobar
fogao|Fogão|d|120|600-2200|fogao,cooktop,forno,forno eletrico
microondas|Micro-ondas|d|84|450-1000|microondas,micro onda
lavadora|Máquina de lavar|d|96|1300-3500|maquina lavar,lavadora,lava roupa,tanquinho,lava louca,secadora
airfryer|Air fryer|d|48|250-800|air fryer,airfryer,fritadeira
arcond|Ar-condicionado|d|96|1500-3500|ar condicionado,climatizador
ventilador|Ventilador|d|48|120-400|ventilador
eletro|Eletroportátil|d|48|80-600|liquidificador,batedeira,cafeteira,sanduicheira,mixer,processador alimento,ferro passar,aspirador,chaleira,panela eletrica,panela pressao eletrica,torradeira
secador|Secador ou chapinha|d|36|80-450|secador,chapinha,prancha cabelo,barbeador,maquina cabelo,maquina cortar cabelo,aparador
colchao|Colchão|d|96|600-2800|colchao,cama box
cama|Cama|d|120|400-2000|cama,beliche,cabeceira
sofa|Sofá|d|96|900-3500|sofa,poltrona
mesa|Mesa|d|96|200-1500|mesa,escrivaninha,mesa jantar,mesa digitalizadora
cadeira|Cadeira|d|72|120-1200|cadeira,cadeira gamer,cadeira escritorio,banqueta
movel|Móvel|d|96|200-2500|movel,guarda roupa,armario,rack,estante,comoda,prateleira,sapateira,painel tv
roupacama|Roupa de cama ou banho|d|36|50-350|lencol,jogo cama,edredom,cobertor,travesseiro,toalha,manta,fronha,cortina,tapete
panela|Panelas|d|60|80-600|panela,jogo panela,frigideira,panela pressao
utensilio|Utensílio de cozinha|d|48|20-250|prato,copo,talher,faca,pote,jogo copo,jogo prato,tabua,marmita,caneca,xicara,bandeja,escorredor,abridor,ralador,forma bolo,assadeira,jarra,lixeira,varal,cabide,organizador
garrafa|Garrafa|d|36|25-180|garrafa,garrafa termica,garrafinha,squeeze,copo termico,copo stanley,stanley
decoracao|Decoração|d|48|20-300|decoracao,quadro,luminaria,abajur,vaso,espelho,led,fita led,lampada,planta,vela aromatica,adesivo parede,porta retrato,poster,arvore natal
ferramenta|Ferramenta|d|84|50-700|ferramenta,furadeira,parafusadeira,chave fenda,jogo chave,martelo,serra,trena,compressor,alicate,parafuso,escada,extensao eletrica,lanterna,canivete,fita isolante,cadeado
construcao|Material de obra|d|120|50-3000|tinta parede,cimento,piso,porta,janela,material construcao,torneira,chuveiro
tenis|Tênis|d|18|120-600|tenis,tenis corrida,sneaker,nike,adidas
sapato|Sapato|d|24|90-400|sapato,bota,sapatenis,coturno,calcado,chuteira,salto
chinelo|Chinelo ou sandália|d|18|25-150|chinelo,sandalia,havaiana,rasteirinha,crocs
moletom|Moletom ou casaco|d|36|80-300|moletom,casaco,jaqueta,blusa frio,sueter,corta vento
jaquetamoto|Roupa de proteção para moto|d|60|200-900|jaqueta moto,jaqueta motociclista,luva moto,capa chuva,bota moto,calca moto
camiseta|Camiseta ou camisa|d|24|30-160|camiseta,camisa,blusa,regata,polo,cropped,top
camisatime|Camisa de time|d|30|100-400|camisa time,camisa futebol,camisa selecao
calca|Calça ou bermuda|d|30|60-260|calca,bermuda,short,jean,legging,saia,calca jean
vestido|Vestido ou roupa social|d|36|80-450|vestido,terno,roupa social,blazer,roupa festa
intima|Roupa íntima ou meia|d|15|15-120|cueca,calcinha,meia,sutia,pijama
roupa|Roupa|d|24|50-250|roupa,look,biquini,sunga
acessorio|Acessório|d|30|20-250|bone,cinto,carteira,chapeu,touca,gravata,guarda chuva,sombrinha,chaveiro,lenco,cachecol,luva,tiara
mochila|Mochila ou bolsa|d|36|80-400|mochila,bolsa,pochete,necessaire
mala|Mala|d|84|150-700|mala,mala viagem
oculos|Óculos|d|30|80-700|oculos,oculos sol,oculos grau,armacao
joia|Joia ou bijuteria|d|60|40-800|anel,colar,pulseira,corrente,brinco,joia,alianca,corrente prata
moto|Moto|d|120|9000-25000|moto,motocicleta,scooter
carro|Carro|d|120|25000-90000|carro,automovel
capacete|Capacete|d|48|150-900|capacete,viseira
pneu|Pneu|d|24|150-600|pneu,pneu moto,pneu carro,camara ar,camera ar
pecamoto|Peça de moto|d|24|40-700|peca moto,kit relacao,relacao moto,pastilha freio,bateria moto,escapamento,retrovisor,bau moto,bau,bateria carro,peca carro,amortecedor
bicicleta|Bicicleta|d|96|600-3000|bicicleta,bike,patinete
academia|Equipamento de treino|d|72|40-1200|halter,anilha,esteira,corda pular,colchonete,equipamento academia,luva academia,barra,bola pilates,joelheira,tatame,saco pancada,luva boxe,oculos natacao,prancha surf,skate,patins,barraca camping,vara pesca
instrumento|Instrumento musical|d|96|300-2500|violao,guitarra,teclado musical,instrumento,ukulele,cavaquinho,bateria musical
livro|Livro|d|60|25-120|livro,manga volume,volume manga,hq
curso|Curso|d|24|30-1500|curso,faculdade,pos graduacao,certificacao
brinquedo|Brinquedo|d|24|30-300|brinquedo,boneca,lego,carrinho brinquedo,pelucia,jogo tabuleiro,action figure,funko,bola,bola futebol,quebra cabeca,baralho,pipa,carta pokemon,boneco
papelaria|Papelaria|c|8|10-120|caderno,caneta,papelaria,agenda,material escolar,papel,lapis,borracha,mochila escolar caderno,impressao,xerox
perfume|Perfume|c|8|80-450|perfume,colonia,desodorante colonia,body splash,eau parfum
cosmetico|Cosmético ou higiene|c|3|15-150|shampoo,condicionador,creme,hidratante,protetor solar,maquiagem,batom,sabonete,desodorante,skincare,serum,pomada,gel cabelo,pasta dente,escova dente,cosmetico,fio dental,absorvente,esmalte,rimel,base maquiagem,lamina barbear,algodao,repelente,fralda,camisinha,preservativo,oleo corporal
suplemento|Suplemento|c|1|50-250|whey,creatina,suplemento,pre treino,vitamina,hipercalorico
remedio|Remédio|c|1|10-200|remedio,medicamento,farmacia,dipirona,curativo,bandaid,xarope,antialergico
biscoito|Biscoito ou doce|c|0|3-50|biscoito,cookie,bolacha,chocolate,doce,bala,sorvete,acai,bombom,bolo,torta,brigadeiro,sobremesa,ovo pascoa,salgadinho,pipoca,chiclete,pirulito,pudim,donut,croissant,panetone,pacoca,waffle,milkshake,picole,gelatina,alfajor,nutella,barra chocolate
lanche|Lanche ou refeição|c|0|15-120|lanche,hamburguer,pizza,ifood,delivery,almoco,jantar,restaurante,comida,sushi,pastel,salgado,marmitex,churrasco,cafe,rodizio,acaraje,coxinha,cachorro quente,hot dog,esfiha,temaki,yakisoba,tapioca,misto quente,sanduiche,quentinha,prato feito,espetinho,mcdonald,burger king,padaria
bebida|Bebida|c|0|5-150|bebida,cerveja,refrigerante,suco,vinho,whisky,vodka,gin,energetico,agua,drink,guarana,coca cola,cha,cachaca,licor,espumante,champanhe,monster,red bull,agua coco
mercado|Compra de mercado|c|1|50-800|mercado,feira,compra mes,supermercado,cesta basica
alimento|Alimento|c|1|3-80|manga,carne,arroz,feijao,leite,fruta,banana,maca,laranja,uva,abacaxi,melancia,melao,morango,mamao,limao,abacate,pera,kiwi,goiaba,maracuja,coco,tomate,cebola,alho,batata,cenoura,alface,verdura,legume,mandioca,milho,ovo,frango,peixe,camarao,linguica,presunto,queijo,manteiga,margarina,iogurte,pao,macarrao,farinha,acucar,sal,oleo cozinha,azeite,molho,atum,sardinha,cuscuz,aveia,granola,cereal,amendoim,castanha,mel,requeijao,feijoada,bacon,picanha
limpeza|Produto de limpeza|c|2|10-150|limpeza,detergente,sabao,amaciante,produto limpeza,papel higienico,esponja,agua sanitaria,desinfetante,vassoura,rodo,balde,saco lixo,pilha,vela,fosforo
pet|Ração ou item de pet|c|1|30-300|racao,petisco,areia gato,pet,antipulga
gasolina|Combustível|c|0|20-250|gasolina,combustivel,etanol,oleo moto,oleo motor
tinta|Tinta de impressora|c|4|40-250|tinta impressora,cartucho,toner
flor|Flores|c|0|30-250|flor,buque,rosa
festa|Festa|e|0|100-3000|festa,decoracao festa,aniversario
viagem|Viagem|e|0|300-5000|viagem,viajem,viajar,passagem,passagem aerea,hotel,hospedagem,airbnb,pousada,excursao,cruzeiro,resort,passeio,aluguel carro,uber,taxi,onibus,pedagio,intercambio
ingresso|Ingresso ou evento|e|0|30-500|ingresso,show,cinema,teatro,festival,bar,balada,parque,estadio,museu,zoologico,aquario,jogo futebol,karaoke,boliche
assinatura|Assinatura|s|1|10-130|assinatura,netflix,spotify,streaming,plano,mensalidade,academia
beleza|Corte ou salão|s|1|25-250|corte cabelo,barbeiro,salao,manicure,unha,cabeleireiro,sobrancelha,depilacao
tatuagem|Tatuagem|d|600|150-1500|tatuagem,tattoo,piercing
saude|Saúde|s|0|80-2500|dentista,consulta,exame,aparelho dental,terapia,psicologo,medico,cirurgia,vacina,plano saude,academia fisioterapia,massagem
conserto|Conserto|s|0|50-900|conserto,manutencao,revisao,troca tela,mao obra,revisao moto
credito|Crédito em jogo|c|0|5-100|robux,skin,gift card,credito jogo,v buck,passe batalha
aposta|Aposta|c|0|0-0|aposta,bet,tigrinho,loteria,rifa,mega sena
vape|Cigarro ou vape|c|0|5-120|cigarro,vape,pod,narguile,essencia`;

  /* essencialidade e categoria dos itens guardados no aparelho; o que não está aqui é desejo / outros */
  const lista = (s) => new Set(s.split(' '));
  const ESSENCIAL = lista('remedio mercado alimento saude limpeza gasolina geladeira fogao colchao cama pneu pecamoto capacete conserto');
  const IMPORTANTE = lista('ssd hd ram fonte pecapc pc notebook monitor celular carregador roteador impressora lavadora microondas ventilador roupacama panela utensilio garrafa ferramenta construcao movel mesa cadeira sofa sapato chinelo tenis moletom jaquetamoto camiseta calca intima roupa mochila oculos cosmetico beleza papelaria livro curso pet eletro moto lanche tinta');
  const CATEGORIA = {};
  Object.entries({
    eletronicos: 'ssd hd ram gpu cpu mobo fonte gabinete cooler pecapc pc notebook macbook monitor teclado mouse mousepad webcam impressora roteador pendrive tablet celular iphone capinha carregador fone caixasom relogio camera tv videogame controle tinta',
    eletrodomesticos: 'geladeira fogao microondas lavadora airfryer arcond ventilador eletro secador', alimentacao: 'mercado alimento biscoito lanche bebida suplemento',
    saude: 'remedio saude cosmetico academia oculos', vestuario: 'tenis sapato chinelo moletom camiseta camisatime calca vestido intima roupa acessorio joia mochila mala',
    transporte: 'moto carro capacete pneu pecamoto bicicleta gasolina jaquetamoto conserto', moradia: 'colchao cama sofa mesa cadeira movel roupacama panela utensilio decoracao construcao limpeza garrafa',
    ferramentas_trabalho: 'ferramenta', educacao: 'livro curso papelaria', lazer: 'jogo brinquedo instrumento festa viagem ingresso credito aposta', assinaturas: 'assinatura',
  }).forEach(([c, s]) => s.split(' ').forEach((i) => { CATEGORIA[i] = c; }));

  const PARA = new Set('de da do das dos para pra pro com em o a os as um uma uns umas e no na meu minha novo nova quero comprar'.split(' '));
  const semAcento = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const raiz = (w) => w.length < 4 ? w : w.replace(/(oes|aes)$/, 'ao').replace(/ns$/, 'm').replace(/([ae])is$/, '$1l').replace(/([rz])es$/, '$1').replace(/s$/, '');
  const PRECO_RE = /(?:r\$\s*(\d[\d.]*(?:,\d{1,2})?))|(?:(\d[\d.]*(?:,\d{1,2})?)\s*(mil\s+)?(?:reais|real|conto|contos|pila)\b)/i;
  const tokens = (s) => semAcento(s).replace(PRECO_RE, ' ').replace(/(.)\1{2,}/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter((w) => w && !PARA.has(w)).map(raiz);
  const TIPOS = { d: 'duravel', c: 'nao_duravel', e: 'servico', s: 'servico' };

  const CAT = DADOS.trim().split('\n').map((l) => {
    const [id, nome, t, vida, faixa, termos] = l.split('|');
    const [min, max] = faixa.split('-').map(Number);
    return { id, nome, tipo: t === 'd' && +vida <= 36 ? 'semi_duravel' : TIPOS[t], vida: Math.max(1, +vida), min, max, termos: termos.split(',').map(tokens) };
  });

  /* distância de edição, para perdoar erro de digitação */
  function dist(a, b) {
    let ant = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const at = [i];
      for (let j = 1; j <= b.length; j++) at[j] = Math.min(ant[j] + 1, at[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      ant = at;
    }
    return ant[b.length];
  }
  const parecida = (a, b) => a === b || (a.length >= 5 && b.length >= 5 && a[0] === b[0] && dist(a, b) <= (Math.min(a.length, b.length) >= 8 ? 2 : 1));

  /* em português o objeto vem primeiro ("capa de celular"): ganha o termo que começa antes; no empate, o mais longo */
  function procurar(tk, igual) {
    let melhor = null;
    CAT.forEach((c) => c.termos.forEach((t) => {
      for (let i = 0; i + t.length <= tk.length; i++) {
        if (!t.every((w, j) => igual(tk[i + j], w))) continue;
        if (!melhor || i < melhor.i || (i === melhor.i && t.length > melhor.n)) melhor = { c, i, n: t.length };
        break;
      }
    }));
    return melhor;
  }
  const chave = (nome) => tokens(nome).join(' ');
  function precoNoTexto(nome) {
    const m = String(nome || '').match(PRECO_RE);
    if (!m) return 0;
    return K.parseNum(m[1] || m[2]) * (m[3] ? 1000 : 1);
  }

  function identificar(nome, mem) {
    mem = mem || {};
    const tk = tokens(nome), k = tk.join(' ');
    if (!tk.length || k.length < 2) return null;
    const ap = (mem.aprendido || {})[k] === 'consumivel' ? 'nao_duravel' : (mem.aprendido || {})[k];
    const exato = procurar(tk, (a, b) => a === b), achou = exato || procurar(tk, parecida), ia = (mem.iaCache || {})[k];
    let r;
    if (achou) {
      const c = achou.c, txt = semAcento(nome);
      let f = 1, qtd = 1;
      const q = txt.replace(PRECO_RE, ' ').trim().match(/^(\d{1,2})\s*(?:x\s*)?(?=[a-z]{3,})(?!tb|gb)/);
      if (q && +q[1] > 1 && +q[1] <= 20) qtd = +q[1];
      let min = c.min, max = c.max;
      const cap = txt.match(/(\d+)\s*(tb|gb)/);
      if (cap && c.id === 'ssd') {
        const tb = cap[2] === 'tb' ? +cap[1] : +cap[1] / 1000;
        [min, max] = tb <= 0.3 ? [200, 500] : tb <= 0.6 ? [350, 900] : tb <= 1.1 ? [800, 1700] : [1600 * tb / 2, 3400 * tb / 2];
      }
      if (/\b(usad[oa]|seminov[oa]|segunda mao)/.test(txt)) f = 0.65;
      min = Math.round(min * f * qtd); max = Math.round(max * f * qtd);
      const teto = (mem.tetos || {})[c.id];
      if (teto && teto * qtd > max) max = teto * qtd;
      r = { id: c.id, nome: c.nome, tipo: c.tipo, vida: c.vida, min, max, qtd, usado: f < 1, duvida: !exato };
      Object.assign(r, { categoria: CATEGORIA[c.id] || 'outros', essencialidade: ESSENCIAL.has(c.id) ? 'essencial' : IMPORTANTE.has(c.id) ? 'importante' : 'desejo', confianca: exato ? 0.85 : 0.6, fonte: 'local' });
      if (exato) { const n = String(nome).replace(PRECO_RE, '').replace(/\s+(de|por|a)\s*$/, '').trim(); r.nome = n.charAt(0).toUpperCase() + n.slice(1); }
    } else {
      /* item fora da lista: chute neutro, com confirmação pedida, em vez de travar */
      r = { id: null, nome: String(nome).replace(PRECO_RE, '').replace(/\s+(de|por|a)\s*$/, '').trim(), tipo: 'semi_duravel', vida: 18, min: 0, max: 0, qtd: 1, categoria: 'outros', essencialidade: 'desejo', confianca: 0.3, fonte: 'chute' };
    }
    if (ia) {
      /* eletrônicos com preço em disparada: a faixa pesquisada em dez/2026 vale mais que a memória da IA */
      const pesquisado = exato && ['ssd', 'ram', 'celular'].includes(r.id), teto = (mem.tetos || {})[k] || 0;
      r = {
        id: k, cat: r.id, nome: ia.item_normalizado, tipo: ia.tipo_bem, vida: Math.max(1, ia.vida_util_estimada_meses),
        min: pesquisado ? r.min : ia.preco_min, max: Math.max(pesquisado ? r.max : ia.preco_max, teto), qtd: 1, usado: r.usado,
        categoria: ia.categoria, essencialidade: ia.essencialidade, confianca: ia.confianca, justificativa: ia.justificativa_classificacao, fonte: 'ia',
      };
    }
    if (ap && ap !== r.tipo) {
      r.tipo = ap;
      r.vida = ap === 'duravel' ? Math.max(r.vida, 48) : ap === 'semi_duravel' ? Math.min(36, Math.max(r.vida, 12)) : 1;
    }
    if (ap) { r.aprendido = true; r.confianca = 1; r.duvida = false; }
    r.precisa_confirmacao = r.confianca < 0.7;
    return r;
  }

  function nivelPreco(id, preco) {
    if (!id.max) return null;
    if (preco > id.max * 1.8) return 'absurdo';
    if (preco > id.max) return 'alto';
    if (/duravel$/.test(id.tipo) && id.tipo !== 'nao_duravel' && id.min >= 100 && !id.usado && preco < id.min * 0.4) return 'suspeito';
    return 'normal';
  }

  const ESPERA = 72 * 36e5;
  const parcelasDe = (S, m) => K.sum(S.itens.filter((i) => (i.forma !== 'cartao' || (i.pessoa || S.cfg.eu) === S.cfg.eu) && K.ativo(i, m) && (i.prog || (i.rec === 'parcelado' && i.parcelas > 1))).map(K.valorMes));

  function decidir(S, inp, hoje) {
    hoje = hoje || new Date();
    const id = inp.ident, preco = inp.preco, desconto = inp.desconto || 0;
    const f = (v, d) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: d });
    const brl = (v) => f(v, 2), brl0 = (v) => f(v, 0), pct = (v) => Math.round(v * 100) + '%';
    const vida = Math.max(1, inp.vida || id.vida);
    const renda = Math.max(1, T.salario(S));
    const m0 = K.mesBase(S.cfg, hoje), m1 = [m0, K.faturaDoDia(hoje, S.cfg)].sort()[1];
    const rend = K.rendMensal(S.cfg) * 0.775; /* líquido: desconta IR de 22,5% */

    function cenario(pag, n) {
      const parc = pag === 'parcelado', m = pag === 'debito' ? m0 : m1;
      const c = M.calcular({
        valor_avista: preco, parcelas: parc ? n : 1, valor_parcela: parc && inp.pag === 'parcelado' ? inp.parcela : 0, taxa_juros_mensal: parc ? (inp.juros || 0) / 100 : 0,
        desconto_avista_pct: desconto, rendimento_liquido_mensal: rend, vida_util_estimada_meses: vida,
        renda_mensal: renda, gasto_fixo_mensal: K.resumo(S, m).gastos - parcelasDe(S, m), parcelas_atuais: parcelasDe(S, m),
      });
      const sim = K.simular(S, { nome: inp.nome, preco: parc ? preco : c.valor_avista_com_desconto, bem: 'duravel', pag, n: c.parcelas, parcela: parc ? c.valor_parcela : 0 }, hoje);
      const toc = sim.meses.filter((x) => x.extra > 0);
      const pior = toc.reduce((a, x) => (x.com < a.com ? x : a), toc[0]);
      return {
        pag, c, sim, pior, neg: toc.some((x) => x.com < 0), folgado: toc.every((x) => x.com >= x.min),
        limite: pag !== 'debito' && sim.total > S.cfg.limiteDisp,
        regra: !parc || (c.comprometimento_livre <= 0.2 && c.comprometimento_renda <= 0.3),
      };
    }

    let e = cenario(inp.pag === 'auto' ? 'debito' : inp.pag, inp.n);
    const np = nivelPreco(id, preco);
    /* teto de parcelas: metade da vida útil, no máximo 12 */
    const maxN = id.tipo === 'nao_duravel' ? 1 : Math.min(12, Math.floor(vida / 2));
    const ops = [2, 3, 4, 5, 6, 8, 10, 12].filter((n) => n <= maxN && preco / n >= 20).map((n) => cenario('parcelado', n));
    if (inp.pag === 'auto' && np !== 'absurdo') {
      const boa = ops.find((o) => o.regra && o.folgado && !o.limite);
      const vistaBoa = e.folgado && (preco <= Math.max(100, renda * 0.15) || !boa || M.melhorPagamento(boa.c, { tipo_bem: id.tipo, vida_util_estimada_meses: vida }).forma === 'a_vista');
      if (!vistaBoa) e = boa || (e.neg && ops.length ? ops[ops.length - 1] : e);
    }

    const c = e.c, parc = e.pag === 'parcelado', mc = parc || e.pag === 'credito1' ? m1 : m0;
    const base = K.resumo(S, m0), gasto = K.sum(((S.orcGastos || {})[m0] || []).map((g) => g.v)), lazer = Math.max(0, base.orc - gasto);
    const reserva = K.sum(S.invest.filter((i) => i.tipo === 'reserva').map((i) => i.saldo));
    const visto = (S.esperas || {})[chave(inp.nome)];
    const reg = M.regras(c, {
      tipo_bem: id.tipo, essencialidade: id.essencialidade, vida_util_estimada_meses: vida, possui_reserva_emergencia: reserva >= renda, pagando: parc ? 'parcelado' : 'a_vista',
      aposta: (id.cat || id.id) === 'aposta', preco: np, estoura_limite: e.limite, mes_negativo: e.neg, valor: c.valor_avista_com_desconto,
      cabe_no_lazer: !parc && c.valor_avista_com_desconto <= lazer, ja_esperou: !!visto && hoje.getTime() - visto >= ESPERA,
    });
    const tr = (x) => reg.travas.includes(x);

    /* melhor pagamento: se a compra é à vista, compara com a parcela mais longa que ainda faz sentido */
    const comp = parc ? c : ops.length ? ops[ops.length - 1].c : null;
    const mp = parc ? M.melhorPagamento(c, { tipo_bem: id.tipo, vida_util_estimada_meses: vida }) : { forma: 'a_vista', motivo: 'escolha' };

    const mot = [], add = (t, txt) => mot.push({ t, txt }), oque = id.nome;
    const faixa = id.max ? `${brl0(id.min)} a ${brl0(id.max)}` : '';
    if (tr('aposta')) add('bad', 'Aposta não é compra nem investimento: o mais provável é perder o valor inteiro.');
    if (np === 'absurdo') add('bad', `Caro para o que é. Faixa comum de ${oque}: ${faixa}. Este sai por ${(preco / id.max).toFixed(1).replace('.', ',')} vezes o topo.`);
    if (np === 'alto') add('warn', `Acima da faixa comum de ${oque} (${faixa}).`);
    if (np === 'suspeito') add('warn', `Barato demais para ${oque} (faixa comum: ${faixa}). Confira a loja e se é original.`);
    if (np === 'normal') add('ok', `Preço dentro da faixa comum de ${oque} (${faixa}).`);
    if (tr('limite')) add('bad', `Passa do limite livre do cartão. Faltam ${brl(e.sim.total - S.cfg.limiteDisp)}.`);
    if (tr('negativo')) add('bad', `Em ${K.fmtMes(e.pior.m)}, a conta ficaria no vermelho: faltariam ${brl(-e.pior.com)}.`);
    else if (!e.folgado) add('warn', `Em ${K.fmtMes(e.pior.m)} fica apertado: sobram ${brl(e.pior.com)}.`);
    else add('ok', `No mês mais apertado (${K.fmtMes(e.pior.m)}), ainda sobram ${brl(e.pior.com)}.`);
    if (tr('livre20')) add('warn', `A parcela leva ${c.renda_livre > 0 ? pct(c.comprometimento_livre) : 'toda a'} da sua renda livre. O teto é 20%.`);
    if (tr('renda30')) {
      let k = 1; while (k < 24 && parcelasDe(S, K.addM(mc, k)) + c.valor_parcela > renda * 0.3) k++;
      add('warn', `Somando com o que você já parcela, dá ${pct(c.comprometimento_renda)} do salário. O teto é 30%.` + (k < 24 ? ` Passa a caber em ${K.fmtMes(K.addM(mc, k))}.` : ''));
    }
    if (tr('consumo')) add('bad', 'Isso acaba antes das parcelas. Pague à vista.');
    if (tr('prazo')) add('bad', `As ${c.parcelas} parcelas duram mais que o uso (${vida === 1 ? 'até 1 mês' : 'cerca de ' + vida + ' meses'}).`);
    if (tr('reserva')) add('warn', `É um desejo, e sua reserva (${brl0(reserva)}) ainda não chegou a 1 salário (${brl0(renda)}).`);
    if (tr('espera72')) {
      const falta = visto ? Math.ceil((ESPERA - (hoje.getTime() - visto)) / 36e5) : 72;
      add('warn', `Regra das 72 horas: valor alto para um desejo. Espere ${falta} horas e simule de novo.`);
    }
    if (comp && np !== 'absurdo') {
      if (comp.juros_embutidos > 0.5) add('warn', `O parcelado embute ${brl(comp.juros_embutidos)} de juros.`);
      if (comp.melhor_matematico === 'parcelado') add('ok', `Em ${comp.parcelas}x, o dinheiro rendendo na reserva pagaria ${brl(comp.diferenca_vp)} da compra.` + (parc ? '' : ' É pouco: à vista evita mais uma parcela.'));
      else add('ok', `À vista você economiza ${brl(comp.diferenca_vp)} em valor de hoje.`);
    }

    const folgas = K.projecao(S, m0, 6).map((r) => Math.max(0, r.sobra - r.min)), folga = K.sum(folgas) / folgas.length;
    const meses = folga >= 30 ? Math.ceil(c.valor_avista_com_desconto / folga) : 0;
    const juntar = meses > 0 && meses <= 60 ? ` Guardando ${brl0(folga)} por mês, você junta em ${meses} ${meses === 1 ? 'mês' : 'meses'}.` : '';
    let texto;
    if (tr('aposta')) texto = 'Melhor deixar esse dinheiro na reserva.';
    else if (np === 'absurdo') texto = `Procure opção de até ${brl0(id.max)}.`;
    else if (reg.veredito === 'COMPRAR') texto = parc && mp.forma === 'parcelado' ? `Parcele em ${c.parcelas}x de ${brl(c.valor_parcela)}.` : 'Pague à vista.';
    else if (tr('consumo') || tr('prazo')) texto = 'Não parcele.' + (e.folgado ? '' : juntar);
    else if (tr('negativo') || tr('limite') || tr('livre20') || tr('renda30')) texto = 'Agora não cabe com folga.' + juntar;
    else if (tr('reserva')) texto = 'Forme a reserva primeiro.' + juntar;
    else texto = 'Espere 72 horas antes de decidir.';

    return Object.assign({}, e.sim, {
      veredito: reg.veredito, travas: reg.travas, motivos: mot, texto, pag: e.pag, bem: id.tipo === 'nao_duravel' ? 'consumivel' : 'duravel', ident: id, nivelPreco: np,
      calc: c, comp, melhor: mp.forma, preco: c.valor_avista_com_desconto, n: c.parcelas, parcela: c.valor_parcela, vida, porMes: c.custo_mes_uso, diasSalario: c.valor_avista_com_desconto / (renda / 30),
      impacto: c.renda_livre > 0 ? c.comprometimento_livre : null,
    });
  }

  const API = { CAT, identificar, decidir, chave, precoNoTexto, nivelPreco };
  if (node) module.exports = API;
  root.Bens = API;
})(typeof window !== 'undefined' ? window : globalThis);
