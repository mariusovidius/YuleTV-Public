import {mistakes} from './mistakes.mjs'
import {existsSync} from 'node:fs'
import {facts} from './facts.mjs'

export const isChristmas = q=>/\b(?:christmas\w*|santa|nativity|sinterklaas|the nutcracker|yule|rudolph|grinch|advent|scrooge|mistletoe|noël|xmas)\b/i.test(q)
export const opener={kind:'Riddle',q:'I’m drawn by eight, but never in ink. I cross the sky on Christmas Eve without wings. What am I?',a:'Santa’s sleigh'}

const read=(kind,rows)=>rows.trim().split('\n').map(line=>{
  const [q,a,...others]=line.split('|')
  const note=(others.length===4||others.length===1)?others.pop():undefined
  return {kind,q,a,others,note}
})

const riddles=read('Riddle',`
I’m a Christmas guest with twenty-four doors, yet nobody ever walks through me. What am I?|An Advent calendar
I wear a crown of needles, a skirt at my feet and a star in my hair. I stay indoors for Christmas. What am I?|A Christmas tree
I’m bought by the roll, judged by my corners and torn apart on Christmas morning. What am I?|Wrapping paper
Two people fight over me at Christmas dinner. The winner gets a crown and a terrible joke. What am I?|A Christmas cracker
I’m a Christmas ring you can’t wear. You see me before the host opens the door. What am I?|A wreath
My toes point down, my mouth stays open and I gain weight while everyone sleeps on Christmas Eve. What am I?|A stocking
I’m a song by Wham!, the title of a film set at Christmas and a memory from one year ago. What am I?|Last Christmas
I have a hook but catch no fish. I hang on a Christmas tree and grow shorter in your mouth. What am I?|A candy cane
I wear a soldier’s uniform at Christmas. My jaw does all the work and I never swallow. What am I?|A nutcracker
I’m a Christmas log that belongs on a plate. Cut me across and you’ll find a spiral. What am I?|A Yule log cake
I share a name with a Roman god. On Christmas Eve I trade a bow and arrow for a harness. Who am I?|Cupid
I’m a Christmas greeting that travels folded, stands on a mantel and carries a family inside. What am I?|A Christmas card
I’m a Christmas tree’s only garment. I hide its stand but leave every branch bare. What am I?|A tree skirt
I live on a Christmas tree, wear a metal cap and show you a curved reflection of your living room. What am I?|A shiny bauble
I enter the house on Christmas Eve through an opening built to let something out. Who am I?|Santa Claus
I sit above your head at Christmas. Two people underneath me may get a little closer. What am I?|Mistletoe
I’m a Christmas visitor with a hat of white, a coat of brown and a row of buttons you can eat. What am I?|A gingerbread man
I’m a Christmas pudding’s traditional last drink. Light me and I turn blue before I disappear. What am I?|Brandy
I hang in a Christmas tree and shine without electricity. I used to be made from silver strips. What am I?|Tinsel
I carry Christmas wishes north, sealed with a lick and sent with a stamp. What am I?|A letter to Santa
I’m a Christmas exchange where drawing a name gives you a job and keeping quiet is part of the fun. What am I?|Secret Santa
I have a belt but no trousers, a buckle but no shoe. Santa loops me round a reindeer. What am I?|A harness
I’m a Christmas decoration with a whole village inside. Turn me upside down to change the weather. What am I?|A snow globe
I have four lights for four Sundays. One by one I grow brighter as Christmas draws near. What am I?|An Advent wreath
In The Twelve Days of Christmas, I’m the only gift that arrives with its own fruit tree. What am I?|A partridge
I have a head, a tail and a place in Christmas pudding. Whoever finds me is lucky. What am I?|A coin
I was built to hold a meal for animals. In a Nativity scene I hold a baby instead. What am I?|A manger
At Christmas I’m tied without a knot in my name. Pull one of my tails and my loops disappear. What am I?|A ribbon bow
I have a roof made of icing and no useful front door. On Christmas Eve you can eat my walls. What am I?|A gingerbread house
I’m the last thing put on many Christmas trees but the first thing you’d see from above. What am I?|A tree topper
You can find me twice in Christmas, once in Santa and never in holly. What letter am I?|S
I’m at the end of Christmas Eve, the start of every elf and nowhere in Rudolph. Which letter am I?|E
At Christmas I’m a tree that only grows backwards. Every new branch takes you a generation into the past. What am I?|A family tree|Start with the people around the table and trace each branch back to parents and grandparents.
A Christmas guest gives me a shake. I tell the whole room what I’m hiding, even through the wrapping. I have a tongue but no voice. What am I?|A bell|The metal tongue inside a bell is called a clapper. It strikes the sides when the bell moves.
Take the first of Christmas, the heart of ice and the end of Noel. Put them in alphabetical order. Which three letters am I?|C, C and L|Christmas starts with C, the middle letter of ice is C and Noel ends with L.
At Christmas I begin as a stick, spend the evening getting shorter and end up as a pool. What am I?|A candle|The flame melts the wax into a pool around the wick.
I travel down a Christmas table in a boat, yet I never get seasick. I make the driest turkey easier to swallow. What am I?|Gravy|A little pouring jug shaped like a long boat gives the clue its name.
Santa and I both have a long list. His grows with good deeds, mine with every trip down a supermarket aisle. What am I?|A Christmas shopping list|The trick is spotting which list belongs in a pocket on the way to the shops.
On a Christmas table I bring a branch to the party. Two people pull me apart, and the longer half gets a wish. What am I?|The wishbone|The forked bone from a roast bird makes two handles. Tradition gives the wish to the larger piece.
I begin Christmas dinner folded flat, then spend the evening on a head. I rule a kingdom made of tissue. What am I?|A paper crown|The crown comes folded inside a Christmas cracker, ready for a brief reign at the dinner table.
`)

const connections=read('Connections',`
film~A broken phone line~Polka players~A hot doorknob|Home Alone|Christmas Vacation|The Santa Clause|Gremlins|A storm cuts the McCallisters’ phone line, a polka band helps Kate get home and Kevin heats the front doorknob.
film~A publishing deal~A mailroom~A revolving door|Elf|The Holiday|Klaus|Scrooged|Buddy’s father publishes books. Buddy causes chaos in the mailroom and discovers the joy of spinning doors.
film~A loose banister~A school dance~A ringing bell|It’s a Wonderful Life|The Bishop’s Wife|White Christmas|Holiday Inn|George keeps pulling the knob off his banister, dances into a pool and hears the bell that marks Clarence getting his wings.
film~A frozen pole~A pink bunny~A leg lamp|A Christmas Story|The Santa Clause|Home Alone|Christmas Vacation|Flick’s tongue sticks to the pole, Ralphie gets bunny pyjamas and his father wins an unforgettable lamp.
film~A wrapped cat~A squirrel~A dry turkey|Christmas Vacation|The Family Stone|The Holiday|Deck the Halls|Aunt Bethany wraps her cat, a squirrel escapes from the tree and the turkey collapses when Clark cuts into it.
film~A red coat~A business card~A rooftop fall|The Santa Clause|Fred Claus|Elf|Bad Santa|Scott finds instructions on the card after Santa falls off the roof. Putting on the coat seals the deal.
country~A Milanese dome~Fish on the eve~Babbo Natale|Italy|Spain|Portugal|Argentina|Milan is home to domed panettone. Many Italian families serve fish on Christmas Eve and call Santa Babbo Natale.
film~A typewriter~A school concert~An arrivals hall|Love Actually|The Holiday|Last Christmas|The Family Stone|Jamie writes by the lake, Sam plays the drums at school and the stories come together at Heathrow.
film~A snowless slope~A sister act~An army reunion|White Christmas|Holiday Inn|The Snowman|The Polar Express|The Haynes sisters join Bob and Phil in Vermont. Their show brings the general’s old troops back together.
film~Turtle doves~A pigeon lady~A toy shop|Home Alone 2|Miracle on 34th Street|Elf|Scrooged|Kevin shares his pair of turtle doves with the pigeon lady and stops the bandits from robbing Duncan’s Toy Chest.
film~A sweatshirt~A steel vault~Bare feet|Die Hard|Lethal Weapon|Batman Returns|Trading Places|A message on a sweatshirt taunts the thieves. While they work on the vault, McClane has to cross glass barefoot.
film~A family feud~A postman~A toymaker|Klaus|The Polar Express|Arthur Christmas|A Christmas Carol|Jesper’s deliveries for the reclusive toymaker help end a feud between the Krums and the Ellingboes.
film~A train ticket~Hot chocolate~A torn pocket|The Polar Express|The Snowman|A Christmas Story|Arthur Christmas|A missing ticket causes panic aboard the train. After the hot chocolate service, another loss awaits the boy and his bell.
film~A rag doll~A spiral hill~A pumpkin king|The Nightmare Before Christmas|Corpse Bride|Frankenweenie|The Book of Life|Sally is the rag doll who joins Jack Skellington, the Pumpkin King, atop Spiral Hill.
story~A warehouse~A boiled pudding~A silent guide|A Christmas Carol|Little Women|The Snowman|The Gift of the Magi|Fezziwig dances in the warehouse, Mrs Cratchit serves pudding and the last spirit points without speaking.
story~A dollar and change~A set of combs~A pocket watch|The Gift of the Magi|A Christmas Carol|Little Women|The Nutcracker|Della starts with $1.87. She and Jim each sell a treasure to buy an accessory for the other’s.
song~A meadow~A parson~A snowman|Winter Wonderland|Let It Snow|Sleigh Ride|Frosty the Snowman|The couple build a snowman in the meadow and imagine him as a clergyman named Parson Brown.
song~Mistletoe~A young witness~A white beard|I Saw Mommy Kissing Santa Claus|Santa Baby|Here Comes Santa Claus|Last Christmas|The child sneaks downstairs and sees Mum kissing Santa and tickling his beard under the mistletoe.
song~A traffic cop~A broomstick~A silk hat|Frosty the Snowman|Jingle Bells|Winter Wonderland|Silver Bells|The old hat brings Frosty to life. He carries a broomstick through town and briefly obeys a traffic officer.
song~A poor man~A page~Deep footprints|Good King Wenceslas|We Three Kings|The First Noel|The Holly and the Ivy|A king and his page take supplies to a poor man. The page finds warmth by stepping in the king’s tracks.
song~A crowded street~Shop windows~A metallic sound|Silver Bells|Jingle Bells|Sleigh Ride|White Christmas|The song follows Christmas shoppers through the city, with the sound of bells carrying above the bustle.
country~A straw goat~Saffron buns~St Lucia|Sweden|Finland|Austria|Poland|Gävle builds a giant straw goat. Saffron buns are a favourite for St Lucia celebrations on December 13.
country~A shoe~A book flood~Thirteen visitors|Iceland|Denmark|Norway|Germany|Books are popular Christmas Eve gifts. In the nights leading up to Christmas, the Yule Lads leave treats in shoes.
country~A wooden shoe~A white horse~A steamboat|The Netherlands|Spain|Finland|Italy|Sinterklaas arrives by steamboat, rides a white horse and leaves small presents in children’s shoes.
`).map(c=>{
  const [topic,...clues]=c.q.split('~')
  const prompt=topic==='country'?'Which country celebrates Christmas this way?':'Which Christmas '+topic+' links these clues?'
  return {...c,clues,prompt,q:prompt+' '+clues.join(' · ')}
})

const trivia=facts.map(({clue,answer,others,note})=>({kind:'Trivia',q:clue,a:answer,others,note}))

// Picture clues stay visible while the crop opens up. The question depends on
// the picture, and every alternative belongs to the same topic.
const pictures=read('Picture round',`
bauble~The town of Lauscha pioneered these glass Christmas decorations. In which country?|Germany|Austria|Poland|Switzerland|Glassblowers shaped the thin hollow ornaments by blowing air into heated glass.
stocking~In the legend behind this Christmas custom, St. Nicholas helped how many daughters?|Three|Two|Four|Five|The gifts of gold provided each young woman with a dowry. Some versions have the coins landing in stockings.
candycane~In which Christmas ballet do candy canes traditionally perform the Russian dance?|The Nutcracker|Coppélia|The Snow Maiden|The Sleeping Beauty|The dance is called the Trepak. Some productions use high-kicking dancers carrying hoops.
wreath~On an Advent version of this Christmas decoration, how many candles mark the Sundays?|Four|Three|Five|Six|One candle is lit for each Sunday. Some wreaths have a fifth, central candle for Christmas Day.
tree~Which royal couple helped popularise this Christmas tradition in Victorian Britain?|Victoria and Albert|George and Mary|Edward and Alexandra|William and Adelaide|An illustration of the royal family around their decorated tree helped spread the fashion in 1848.
gingerbread~Which fairy tale features an edible cottage much like this Christmas creation?|Hansel and Gretel|The Snow Queen|Thumbelina|The Golden Goose|The children start eating the house before they discover who lives inside.
nutcracker~Which writer’s story inspired the Christmas ballet named after this figure?|E. T. A. Hoffmann|Hans Christian Andersen|Charles Dickens|Lewis Carroll|Hoffmann’s tale features a mouse king with seven heads. The ballet came via an adaptation by Alexandre Dumas.
present~In a White Elephant Christmas exchange, what can you usually do instead of unwrapping a new gift?|Steal an opened gift|Auction a gift|Open two gifts|Draw another name|A popular house rule limits how many times the same present can change hands.
poinsettia~This Christmas plant is named after Joel Poinsett. What was his profession in Mexico?|Diplomat|Missionary|Journalist|Naval officer|Poinsett represented the United States in Mexico and sent specimens of the plant back home.
hat~Which actor inherits this Christmas uniform after an accident on his roof in 1994?|Tim Allen|Chevy Chase|Bill Murray|Rick Moranis|His character Scott Calvin takes over the job thanks to some remarkably consequential fine print.
globe~Erwin Perzy’s original workshop still makes this Christmas souvenir in which capital?|Vienna|Prague|Budapest|Berlin|The snow globe uses tiny suspended particles that settle slowly when the dome is shaken.
holly~In the Christmas carol, which plant shares the title with this one?|Ivy|Mistletoe|Rosemary|Laurel|The Holly and the Ivy takes its name from two plants that keep their colour through the winter.
bells~Which Christmas standard takes its tune from a Ukrainian song about a swallow?|Carol of the Bells|Silver Bells|Jingle Bells|I Heard the Bells|The repeating four-note figure in Shchedryk suggested the sound of bells to the English lyricist.
sleigh~Which Christmas standard was first published under a title describing this vehicle?|Jingle Bells|Sleigh Ride|Winter Wonderland|Silver Bells|The 1857 title was The One Horse Open Sleigh. The modern title puts the focus on the harness bells.
reindeer~Which of Santa’s team is named immediately after Comet in the Christmas poem?|Cupid|Dancer|Prancer|Vixen|Comet and Cupid are the fifth and sixth names called out, just before the final pair.
cookie~Which Christmas spice in this biscuit comes from an underground stem?|Ginger|Cinnamon|Nutmeg|Cloves|The knobbly piece we grate is a rhizome, an underground stem that stores food for the plant.
lights~In which decade did Edward Johnson first string these electric Christmas decorations together?|1880s|1860s|1900s|1920s|Johnson displayed his tree in New York in 1882, with red, white and blue electric bulbs.
star~Which group follows this Christmas symbol in the Gospel of Matthew?|The Magi|The shepherds|The innkeepers|The apostles|The Magi follow the star to Bethlehem. In Luke’s account the shepherds hear the news from an angel.
pudding~Traditionally, when do British families mix this Christmas dessert on Stir-up Sunday?|Just before Advent|First Sunday of Advent|Third Sunday of Advent|Last Sunday of Advent|The day takes its nickname from a church prayer that begins with a request to stir up the will.
santa~Which illustrator drew this Christmas visitor for Harper’s Weekly in the 1860s?|Thomas Nast|Norman Rockwell|Haddon Sundblom|John Tenniel|His Civil War illustrations helped establish the familiar bearded figure in American Christmas imagery.
train~Which Christmas film features this kind of transport and a boy who receives a silver bell?|The Polar Express|Arthur Christmas|Klaus|The Christmas Train|Only people who still believe in Santa can hear the little bell ring.
fireplace~What does St. Nicholas place beside his nose before going up here in the Christmas poem?|A finger|A pipe|A mitten|A bell|His tiny gesture signals his departure. He rises up the chimney and returns to his waiting team.
log~What is the French name for this traditional Christmas dessert?|Bûche de Noël|Galette des rois|Croquembouche|Pain d’épices|Bûche means log. Rolled sponge makes the rings and a fork dragged through icing makes the bark.
angel~New York’s Met hangs figures like these above a Christmas crèche from which Italian city?|Naples|Venice|Florence|Milan|The museum’s Neapolitan Nativity scene includes street vendors and villagers as well as the Holy Family.
`).map(c=>{
  const [id,q]=c.q.split('~')
  return {...c,q,img:'/pictures/'+id+'.png'}
}).filter(c=>existsSync(new URL('./public'+c.img,import.meta.url)))

export const shuffle = list => {
  const copy = [...list]
  for(let i=copy.length-1;i>0;i--) {
    const j = Math.floor(Math.random()*(i+1))
    ;[copy[i],copy[j]] = [copy[j],copy[i]]
  }
  return copy
}

export const decks={'Trivia':trivia,'Riddle':riddles,'Um, Actually…':mistakes,'Picture round':pictures,Connections:connections}
export const kinds=Object.keys(decks).filter(k=>decks[k].length)
export function makeDeck(){
  const bags={}, last={},recent=[]
  let order=[], filter=''
  return (enabled)=>{
    const selection=enabled.join('|')
    if(selection!==filter||!order.length){
      filter=selection
      if(enabled.every(k=>bags[k]?.length===0))for(const k of enabled)delete bags[k]
      // Space smaller rounds through the whole broadcast, with a varied opening.
      const intro=['Trivia','Connections','Picture round','Trivia','Um, Actually…','Riddle']
      const first=intro.filter(k=>enabled.includes(k)&&(bags[k]?.length??decks[k].length)>=intro.filter(t=>t===k).length)
      const rest=enabled.flatMap(kind=>{
        const n=(bags[kind]?.length??decks[kind].length)-first.filter(t=>t===kind).length
        return Array.from({length:n},(_,i)=>({kind,position:(i+Math.random())/n}))
      })
      order=[...first,...rest.sort((a,b)=>a.position-b.position).map(s=>s.kind)].reverse()
    }
    const kind=order.pop()
    let c
    {
      if(!bags[kind]?.length){
        bags[kind]=shuffle(decks[kind])
        if(bags[kind].at(-1)===last[kind])bags[kind].reverse()
      }
      const bag=bags[kind]
      const index=bag.findLastIndex(x=>!recent.includes(x.a))
      c=last[kind]=bag.splice(index,1)[0]
    }
    recent.push(c.a)
    if(recent.length>60)recent.shift()
    if(kind==='Riddle'||c.correction)return c
    return {...c,choices:shuffle([c.a,...c.others])}
  }
}
