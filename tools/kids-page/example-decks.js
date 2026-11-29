const ERASER = '<svg viewBox="0 0 120 80" width="1em" height="1em" role="img" aria-label="eraser"><g transform="rotate(-12 60 40)"><rect x="12" y="20" width="96" height="40" rx="9" fill="#ff9fb8" stroke="#d9637f" stroke-width="3"/><rect x="58" y="20" width="50" height="40" rx="2" fill="#5b8def" stroke="#3a64c4" stroke-width="3"/><rect x="100" y="20" width="8" height="40" rx="3" fill="#ff9fb8" stroke="#d9637f" stroke-width="3"/><path d="M20 28h28" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/></g></svg>';
const TABS = [
  {id:'food',   label:'Yummy Food'},
  {id:'school', label:'My Pencil Case'},
  {id:'want',   label:'I Want to Buy …'},
  {id:'price',  label:'How Much Is It?'},
  {id:'cheap',  label:'Cheap or Expensive?'},
  {id:'many',   label:'How Many?'},
  {id:'which',  label:'Dollars or Cookies?'},
  {id:'buy',    label:'At the Shop'},
  {id:'robo',   label:'Robo Goes Shopping'},
  {id:'math',   label:'Shop Math'},
  {id:'fill',   label:'Fill It In'},
  {id:'build',  label:'Build It'},
  {id:'odd',    label:'Odd One Out'},
  {id:'draw',   label:'Draw'}
];

const FORTUNE = [];
const LIKES = [['🍕', 'pizza'], ['🍦', 'ice cream'], ['🐱', 'cats'], ['🐶', 'dogs']];
const VET = ['👧', '👩'];

const DECKS = {
  food: [
    story_({emo:'🍎'}, ['It’s an apple.'], 'sun'),
    story_({emo:'🍌'}, ['It’s a banana.'], 'sun'),
    story_({emo:'🍪'}, ['It’s a cookie.'], 'sun'),
    story_({emo:'🧃'}, ['It’s juice.'], 'sun'),
    story_({emo:'🍦'}, ['It’s ice cream.'], 'sun'),
    quiz_('A', {g:'sun', v:{emo:'🍌'}, q:'What is it?', opts:['It’s an apple.', 'It’s a banana.'], a:1}),
    quiz_('A', {g:'sun', v:{emo:'🍪'}, q:'What is it?', opts:['It’s a cookie.', 'It’s juice.'], a:0}),
    quiz_('A', {g:'sun', v:{emo:'🧃'}, q:'What is it?', opts:['It’s ice cream.', 'It’s juice.'], a:1}),
    quiz_('A', {g:'sun', v:{emo:'🍎'}, q:'What is it?', opts:['It’s an apple.', 'It’s a cookie.'], a:0}),
    quiz_('A', {g:'sun', v:{emo:'🍦'}, q:'What is it?', opts:['It’s a banana.', 'It’s ice cream.'], a:1}),
    type_('A2', {emo:'🍎'}, 'It’s an _.', 'apple', {bank:'apple · banana', g:'sun'}),
    type_('A2', {emo:'🍪'}, 'It’s a _.', 'cookie', {bank:'cookie · juice', g:'sun'}),
    type_('A2', {emo:'🍌'}, 'It’s a _.', 'banana', {bank:'apple · banana', g:'sun'})
  ],

  school: [
    story_({emo:'✏️'}, ['It’s a pencil.'], 'teal'),
    story_({emo:'📓'}, ['It’s a notebook.'], 'teal'),
    story_({svg:ERASER}, ['It’s an eraser.'], 'teal'),
    quiz_('S', {g:'teal', v:{emo:'📓'}, q:'What is it?', opts:['It’s a pencil.', 'It’s a notebook.'], a:1}),
    quiz_('S', {g:'teal', v:{svg:ERASER}, q:'What is it?', opts:['It’s an eraser.', 'It’s a cookie.'], a:0}),
    quiz_('S', {g:'teal', v:{emo:'✏️'}, q:'What is it?', opts:['It’s a notebook.', 'It’s a pencil.'], a:1}),
    quiz_('S', {g:'teal', v:{emo:'🎒✏️📓'}, q:'What is in my bag?', opts:['A pencil and a notebook.', 'An apple and a banana.'], a:0}),
    type_('S2', {emo:'✏️'}, 'I have a _.', 'pencil', {bank:'pencil · notebook', g:'teal'}),
    type_('S2', {svg:ERASER}, 'I have an _.', 'eraser', {bank:'eraser · apple', g:'teal'}),
    type_('S2', {emo:'📓'}, 'This is my _.', 'notebook', {bank:'pencil · notebook', g:'teal'})
  ],

  want: [
    story_({emo:'👧🍦'}, ['I want to buy ice cream!'], 'sun'),
    story_({emo:'👦✏️'}, ['I want to buy a pencil.'], 'teal'),
    quiz_('W', {g:'sun', v:{emo:'👧🍎'}, q:'What do you want to buy?', opts:['I want to buy an apple.', 'I want to buy a pencil.'], a:0}),
    quiz_('W', {g:'sun', v:{emo:'👧📓'}, q:'What do you want to buy?', opts:['I want to buy juice.', 'I want to buy a notebook.'], a:1}),
    quiz_('W', {g:'sun', v:{emo:'👧🍪'}, q:'What do you want to buy?', opts:['I want to buy a cookie.', 'I want to buy an eraser.'], a:0}),
    quiz_('W', {g:'sun', v:{emo:'👦🧃'}, q:'What does he want to buy?', opts:['He wants to buy ice cream.', 'He wants to buy juice.'], a:1}),
    type_('W2', {emo:'📓'}, 'I want to _ a notebook.', 'buy', {bank:'buy · have', g:'sun'}),
    type_('W2', {emo:'🍌'}, 'I _ to buy a banana.', 'want', {bank:'want · have', g:'sun'}),
    build_('W3', {emo:'🍪'}, ['I', 'want', 'to', 'buy', 'a', 'cookie.'], [3, 5, 0, 4, 2, 1])
  ],

  price: [
    chat_([['me', 'How much is it?'], ['them', 'It’s two dollars.']]),
    story_({emo:'🏪🍎🍌🍪'}, ['Welcome to the shop!', 'An apple is 2 dollars. A banana is 1 dollar. A cookie is 3 dollars.'], 'sun'),
    quiz_('P', {g:'sun', v:{emo:'🍎'}, q:'How much is the apple?', opts:['2 dollars', '3 dollars'], a:0}),
    quiz_('P', {g:'sun', v:{emo:'🍪'}, q:'How much is the cookie?', opts:['1 dollar', '3 dollars'], a:1}),
    quiz_('P', {g:'sun', v:{emo:'🍌'}, q:'How much is the banana?', opts:['1 dollar', '2 dollars'], a:0}),
    story_({emo:'📓✏️'}, ['A notebook is 5 dollars.', 'A pencil is 1 dollar.'], 'teal'),
    quiz_('P', {g:'teal', v:{emo:'📓'}, q:'How much is the notebook?', opts:['5 dollars', '1 dollar'], a:0}),
    quiz_('P', {g:'teal', v:{emo:'✏️'}, q:'How much is the pencil?', opts:['5 dollars', '1 dollar'], a:1}),
    type_('P2', {emo:'🧃❓'}, 'How _ is it?', 'much', {bank:'much · many', g:'sun'})
  ],

  cheap: [
    story_({emo:'✏️1️⃣💵'}, ['The pencil is 1 dollar.', 'It’s cheap!'], 'teal'),
    story_({emo:'🚲💰💰💰'}, ['The bike is 300 dollars.', 'It’s expensive!'], 'orng'),
    quiz_('C', {g:'teal', v:{emo:'🍌1️⃣💵'}, q:'The banana is 1 dollar.', opts:['It’s cheap!', 'It’s expensive!'], a:0}),
    quiz_('C', {g:'orng', v:{emo:'📺💰💰💰'}, q:'The TV is 500 dollars.', opts:['It’s cheap!', 'It’s expensive!'], a:1}),
    quiz_('C', {g:'orng', v:{emo:'🍦💰💰'}, q:'The ice cream is 100 dollars!', opts:['It’s cheap!', 'It’s expensive!'], a:1}),
    quiz_('C', {g:'teal', v:{emo:'🍪2️⃣💵'}, q:'The cookie is 2 dollars.', opts:['It’s cheap!', 'It’s expensive!'], a:0}),
    quiz_('C', {g:'orng', v:{emo:'🐴💰💰💰'}, q:'The horse is 1000 dollars.', opts:['It’s cheap!', 'It’s expensive!'], a:1}),
    type_('C2', {emo:'✏️1️⃣💵'}, 'It’s _!', 'cheap', {bank:'cheap · expensive', g:'teal'}),
    type_('C2', {emo:'🚲💰💰💰'}, 'It’s _!', 'expensive', {bank:'cheap · expensive', g:'orng'})
  ],

  many: [
    story_({emo:'🍎🍎🍎'}, ['How many apples?', 'Three apples.'], 'plum'),
    quiz_('N', {g:'plum', v:{emo:'🍪🍪'}, q:'How many cookies?', opts:['Two cookies.', 'Five cookies.'], a:0}),
    quiz_('N', {g:'plum', v:{emo:'✏️✏️✏️✏️'}, q:'How many pencils?', opts:['Three pencils.', 'Four pencils.'], a:1}),
    quiz_('N', {g:'plum', v:{emo:'🍌🍌🍌🍌🍌'}, q:'How many bananas?', opts:['Five bananas.', 'Two bananas.'], a:0}),
    quiz_('N', {g:'plum', v:{emo:'📓'}, q:'How many notebooks?', opts:['Two notebooks.', 'One notebook.'], a:1}),
    quiz_('N', {g:'plum', v:{emo:'🧃🧃🧃'}, q:'How many juices?', opts:['Three juices.', 'Six juices.'], a:0}),
    chat_([['them', 'How many cookies?'], ['me', 'Two, please.']]),
    quiz_('N2', {g:'plum', v:{emo:'🍪❓'}, q:'How many cookies do you want?', opts:['Two, please.', 'It’s two dollars.'], a:0}),
    type_('N3', {emo:'🍎🍎❓'}, 'How _ apples?', 'many', {bank:'much · many', g:'plum'})
  ],

  which: [
    quiz_('Q', {g:'sun', v:{emo:'🍪💵❓'}, q:'How much is it?', opts:['It’s 3 dollars.', 'Three cookies.'], a:0}),
    quiz_('Q', {g:'plum', v:{emo:'🍪🍪🍪❓'}, q:'How many cookies?', opts:['It’s 3 dollars.', 'Three cookies.'], a:1}),
    quiz_('Q', {g:'sun', v:{emo:'✏️💵❓'}, q:'How much is the pencil?', opts:['It’s 1 dollar.', 'One pencil.'], a:0}),
    quiz_('Q', {g:'plum', v:{emo:'🍌🍌❓'}, q:'How many bananas?', opts:['Two bananas.', 'It’s 2 dollars.'], a:0}),
    quiz_('Q', {g:'sun', v:{emo:'📓💵❓'}, q:'How much is the notebook?', opts:['Five notebooks.', 'It’s 5 dollars.'], a:1}),
    type_('Q2', {emo:'💵❓'}, 'How _ is it?', 'much', {bank:'much · many', g:'sun'}),
    type_('Q2', {emo:'✏️✏️❓'}, 'How _ pencils?', 'many', {bank:'much · many', g:'plum'})
  ],

  buy: [
    chat_([['them', 'Hello! Can I help you?'], ['me', 'I want to buy cookies.'], ['them', 'How many?'], ['me', 'Two, please. How much is it?'], ['them', 'It’s four dollars.'], ['me', 'It’s cheap! Here you are.']]),
    quiz_('B', {g:'orng', v:{emo:'👧🏪'}, q:'What does she want to buy?', opts:['Cookies.', 'Juice.'], a:0}),
    quiz_('B', {g:'orng', v:{emo:'🍪❓'}, q:'How many cookies?', opts:['Two.', 'Four.'], a:0}),
    quiz_('B', {g:'orng', v:{emo:'💵❓'}, q:'How much is it?', opts:['Two dollars.', 'Four dollars.'], a:1}),
    chat_([['them', 'Hello! Can I help you?'], ['me', 'I want to buy a notebook. How much is it?'], ['them', 'It’s twenty dollars.'], ['me', 'It’s expensive!'], ['them', 'OK. It’s five dollars.'], ['me', 'Here you are.']]),
    quiz_('B2', {g:'teal', v:{emo:'👦🏪'}, q:'What does he want to buy?', opts:['A pencil.', 'A notebook.'], a:1}),
    quiz_('B2', {g:'teal', v:{emo:'📓💰'}, q:'Twenty dollars! It’s …', opts:['cheap.', 'expensive.'], a:1})
  ],

  robo: [
    story_({emo:'🤖🏪'}, ['Robo goes to the shop.', 'He wants to buy juice and a pencil.'], 'blue'),
    quiz_('R', {g:'orng', v:{emo:'🤖🍎'}, q:'Robo: “It’s a banana!”', opts:['Yes, Robo!', 'No, Robo! It’s an apple!'], a:1}),
    quiz_('R', {g:'orng', v:{emo:'🤖✏️💰💰💰'}, q:'Robo: “The pencil is 500 dollars. It’s cheap!”', opts:['Yes, Robo!', 'No, Robo! It’s expensive!'], a:1}),
    quiz_('R', {g:'orng', v:{emo:'🤖🍪🍪🍪'}, q:'Robo: “Two cookies!”', opts:['Yes, Robo!', 'No, Robo! Three cookies!'], a:1}),
    story_({emo:'🧃2️⃣💵'}, ['Juice is 2 dollars.', 'Robo has 5 dollars.'], 'sun'),
    quiz_('R', {g:'orng', v:{emo:'🤖💵'}, q:'Robo: “My change is 3 dollars!”', opts:['Yes, Robo!', 'No, Robo!'], a:0}),
    quiz_('R', {g:'orng', v:{emo:'🤖📓'}, q:'Robo: “It’s a pencil!”', opts:['Yes, Robo!', 'No, Robo! It’s a notebook!'], a:1}),
    story_({emo:'🤖🧃✏️😀', anim:'hop'}, ['Robo has juice and a pencil.', 'He is happy!'], 'teal'),
    quiz_('R2', {g:'teal', v:{emo:'🤖🏪'}, q:'What does Robo buy?', opts:['Juice and a pencil.', 'Cookies and a banana.'], a:0}),
    quiz_('R2', {g:'teal', v:{emo:'🤖😀'}, q:'Is Robo happy?', opts:['Yes, he is.', 'No, he isn’t.'], a:0})
  ],

  math: [
    quiz_('M', {g:'plum', v:{emo:'🍎🍎🍎'}, q:'An apple is 2 dollars. You want three apples. How much is it?', opts:['6 dollars', '5 dollars'], a:0}),
    quiz_('M', {g:'plum', v:{emo:'🍪🍪🍪🍪'}, q:'A cookie is 1 dollar. You want four cookies. How much is it?', opts:['5 dollars', '4 dollars'], a:1}),
    quiz_('M', {g:'plum', v:{emo:'✏️✏️'}, q:'A pencil is 3 dollars. You want two pencils. How much is it?', opts:['6 dollars', '5 dollars'], a:0}),
    quiz_('M', {g:'sun', v:{emo:'💵🔟 📓4️⃣'}, q:'You have 10 dollars. A notebook is 4 dollars. What is your change?', opts:['6 dollars', '14 dollars'], a:0}),
    quiz_('M', {g:'sun', v:{emo:'💵5️⃣ 🍦3️⃣'}, q:'You have 5 dollars. Ice cream is 3 dollars. What is your change?', opts:['8 dollars', '2 dollars'], a:1}),
    quiz_('M', {g:'sun', v:{emo:'💵3️⃣ 📓5️⃣'}, q:'You have 3 dollars. The notebook is 5 dollars.', opts:['I have enough!', 'It’s too much!'], a:1}),
    quiz_('M', {g:'plum', v:{emo:'🧃🧃🧃🧃🧃'}, q:'Juice is 2 dollars. You want five juices. How much is it?', opts:['10 dollars', '7 dollars'], a:0})
  ],

  fill: [
    type_('L', {emo:'💵❓'}, 'How _ is it?', 'much', {bank:'much · many', g:'sun'}),
    type_('L', {emo:'🍪🍪❓'}, 'How _ cookies?', 'many', {bank:'much · many', g:'plum'}),
    type_('L', {emo:'🧃'}, 'I want to _ juice.', 'buy', {bank:'buy · have', g:'sun'}),
    type_('L', {emo:'📺💰💰💰'}, 'The TV is _!', 'expensive', {bank:'cheap · expensive', g:'orng'}),
    type_('L', {emo:'🍌1️⃣💵'}, 'The banana is _!', 'cheap', {bank:'cheap · expensive', g:'teal'}),
    type_('L', {emo:'✏️'}, 'It’s a _.', 'pencil', {bank:'pencil · cookie', g:'teal'}),
    type_('L', {svg:ERASER}, 'It’s an _.', 'eraser', {bank:'eraser · apple', g:'teal'}),
    type_('L', {emo:'🍦'}, 'I want to buy ice _.', 'cream', {bank:'cream · juice', g:'sun'})
  ],

  build: [
    build_('U', {emo:'💵❓'}, ['How', 'much', 'is', 'it?'], [2, 0, 3, 1]),
    build_('U', {emo:'🍎'}, ['I', 'want', 'to', 'buy', 'an', 'apple.'], [4, 1, 5, 3, 0, 2]),
    build_('U', {emo:'🍪🍪❓'}, ['How', 'many', 'cookies?'], [2, 0, 1]),
    build_('U', {emo:'📓💰💰'}, ['The', 'notebook', 'is', 'expensive.'], [3, 0, 2, 1]),
    build_('U', {emo:'✏️1️⃣💵'}, ['The', 'pencil', 'is', 'cheap.'], [2, 3, 1, 0]),
    build_('U', {emo:'🍌🍌'}, ['Two', 'bananas,', 'please.'], [2, 0, 1])
  ],

  odd: [
    quiz_('D', {g:'teal', q:'Which one is NOT food?', opts:['🍎 apple', '✏️ pencil', '🍌 banana'], a:1}),
    quiz_('D', {g:'teal', q:'Which one is NOT for school?', opts:['📓 notebook', '🍦 ice cream', '✏️ pencil'], a:1}),
    quiz_('D', {g:'teal', q:'Which one is NOT a drink?', opts:['🧃 juice', '🥛 milk', '🍪 cookie'], a:2}),
    quiz_('D', {g:'teal', q:'Which one is NOT cheap?', opts:['✏️ 1 dollar', '🚲 300 dollars', '🍌 1 dollar'], a:1}),
    quiz_('D', {g:'teal', q:'Which one is NOT a number?', opts:['five', 'cookie', 'ten'], a:1})
  ],

  draw: [
    show_({emo:'🎨'}, 'Draw your shop!', ['I want to buy …', 'It’s … dollars.'], 'teal', 'do'),
    {t:'end', g:'sun'}
  ]
};
