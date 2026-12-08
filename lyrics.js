// Song lyrics, shown in the lyrics window.
// Each song is plain text between backticks. A blank line starts a new verse.
// The names must match data-title on the songs in index.html.

const LYRICS = {
  "Wishful Thinking": `
How many tears does it take to win a piece of land?
How many years will it take before you shake my hand?
I’m a dreamer
And you’re the only one I dream about
My redeemer,
Sleeping with the shadows, never getting out.

Wishful thinking is a fleeting crime
Robbing my time
Leaving no sign
You play the thief
And I will play the blind
And if you’re stealing my mind
Let me see what you find

How many years does it take to get you out of my mind?
I'm a kid who just needs to be freed, 'cause all his dreams were left behind
Are you a filler
Filling up the space between my lines?
Artistic killer
Fighting for the rhyme before you pour the wine

Wishful thinking is a fleeting crime
Robbing my time
Leaving no sign
You’ll play the thief
And I will play the blind
And if you’re stealing my mind
Let me see what you find
`,

  "Salty": `
Creatures
Salty creatures
Are falling from the sky
Slowly, they fill the ocean
Water with sodium chloride

Greetings from strangers
Sailing through space and time
All tiny angels have drowned

Dream
On the paper
Tales of wounded clouds
We’re chasing letters
Before we come back to the ground

Creatures
Salty creatures
Dripping from my eyes
Sweetly, in devotion
We are heading to a new low tide

Greetings from strangers
Sailing through space and time
All tiny angels have drowned

I guess it was a dream
On the paper
Tales of wounded clouds
We’re chasing letters
Before we come back to the ground
`,

  "Epiphany": `
You call it God - I call it pain
And you said - “I think it’s magic you just can’t explain”
I said - “Baby, this is nature, the only magic I know is you”

Now empty bottles are spinning my head,
I said - “All my favorite artists are dead”
You said, “Hold on, my baby you haven’t heard me singing in bed”

Wait,
Before it’s too late.
If it feels like an epiphany,
It doesn't mean it’s a symphony.

I call it love, and you call it a phase
We’re making love in so many ways
Arrangements of our bodies
Makes me wonder if God lives within you
Now broken glasses crash over my head
And my blood’s all over her hands
She sings, ‘Everybody’s got to learn sometimes’,
And my lesson was you.

Wait,
Before it’s too late.
If it feels like an epiphany,
It doesn’t mean it’s a symphony.

Maybe not tonight
’Cause baby I don’t feel alright
`,

  "The Dream Is Over": `
The dream is over
The dream is over
One day you left - was there a sign?
The last to leave is turning off the lights

The dream is over
Run out of clovers
You packed your clothes - I closed my eyes
The last to leave is turning off the lights

In the end
All the pain you get
Is equal to all the pain you’ve made

It's too late
To save your honor
It's too late
The dream is over
There’s no return from this fight
Some regrets on the flight

In the end
All the pain you get
Is equal to all the pain you’ve made
In the end
Who’s the last to stand?
Trading blood
So you leave the land
`,

  "HoneyBees": `
Something in the way she snoozed me
Tells me that I need another lover
Something in the crumbs she leaves behind
Makes me blind

Paper tiger bites the shotgun
Stork-legged elephants in the sky
And all this sadness in my pillow
My delight

Sweet memories
Buzz around like honeybees
In my dream
It was you
Laid next to the sacred fruit

I see objects in the mirror
Getting closer over time
I tried to catch it but I missed the sign
Another dream goes down
I would give everything
Just to stay in your lines

Sweet memories
Buzz around like honeybees
In my dream
It was you
Laid next to the sacred fruit
Gun to the head
She pulled the trigger in my bed
And the blood on her hands
Like a sweet red cellophane

Sleep in silence someday
That’s all I’ve wanted to say
Sleep in silence someday
That’s all I’m asking today
`,

  "Temporary Beauty": `
They found you deep in the snow
Making angels for show
A train is coming up, you can tell
By the sound of spinning wheels

They’re tearing up all the ropes
Tearing up all your hopes
Before you know, you’re in jail
Just to keep you from that rail

Temporary beauty’s not a crime
Just a living sign
For all the people on the way
All the passing strangers will clap their hands
Better take that chance
Before you fade away

They wake you up in a cell
Someone’s ringing the bell
It’s time to visit the judge
And my defense will go like this -

Temporary beauty’s not a crime
Just a living sign
For all the people on the way
All the passing strangers will clap their hands
Better take that chance
Before you fade away
`,

  "Love Will Fall In Me": `
Love will fall in me
I know
Day by day I see
The cage and the key
I’ve been holding,
Yet shivering inside
It’s just a mental freeze
Served with extra cheese

Locked inside my dream
I know
Unfinished fantasy
Take it for free
I’ve been holding
This garbage in my mind -
Words that have no rhyme
Floating out of time

What goes around
Never comes around (no)
But tonight I feel that we’re the lost and found
What goes around
Never comes around
But tonight I feel that we’re the lost and found
Again and again, and I fuck it all over again
Again and again, let me sing it all over again
`,

  "Crumbs On the Floor": `
The time has finally come
Claiming the crown
Or leaving town
Fools and Kings
On the hill
Race for the queen
Chasing the wind
She’s whispering sweet notes to my ears
I’ve put on my empty face
Just to make some space
What happened to the golden boy
That used to talk to stars before
But now he’s only looking for
Crumbs on the floor

I’m still dreaming,
Collapsing buildings
Leave us with one choice-
It’s a date, it’s a date.
I’m still wondering
What it feels like
To wear your skin -
Every day, every day.

Two years of waiting for a sign,
We’re bracing the broken wings
And counting the lonely rings
Some vicious clowns
Are messing up my town
She's too busy on her phone
Scrolling till dawn
What happened to the golden boy
That used to talk to stars before
But now he’s only looking for
Crumbs on the floor

I’m still dreaming,
Collapsing buildings
Leave us with one choice-
It’s a date, it’s a date.
I’m still wondering
What it feels like
To wear your skin -
Every day, every day.
`,

  "HellVen": `
We share the same moon
When we go to sleep
We breathe the same air
When we’re shooting to the sky
I’m getting tired
Of this holy dirt
We hit the target
But we’re missing the mark

I’ve learned my lesson
In hell, there’s heaven
Tomorrow we will laugh again
Laugh with the pain
Again and again

We share the same dreams
When we go to sleep
We praise the same God
Every morning, every night
We’re deep down in limbo
Why can’t you see?
This land is bleeding
From the river to the sea

I’ve learned my lesson
In hell, there’s heaven
Tomorrow we will laugh again
Laugh with the pain
Again and again
`,

  "Over Your Shoulder": `
You promised silence for pain
While we paid with lovers and friends
You washed the blood off your hands
Empty words, again and again

Their silhouettes sneaking to my ears
Another day goes by, another year

I’m standing up to sit back down
Time is running, we’re getting older
Another picture of a new ghost town
Looking over your shoulder

Their silhouettes sneaking to my ears
Another day goes by, another year

A pretty face telling bad news
Faking smiles, counting the views
Looking back, the damage was done
Same empty words in the land of the sun

Their silhouettes sneaking to my ears
Another day goes by, another year
I’m standing up to sit back down
Time is running, we’re getting older
Another picture of a new ghost town
Looking over your shoulder
`,

  "Limited Time": `
Everything’s clear
When I’m alone with you
I’m reliving the moments
And squeezing all the juice
It’s another night of endless doomscrolling
We have limited time on this spinning giant ball
It’s true - I'd love to be with you

Everything sucks
When I’m alone at home
And thinking about all the silence in my room
Waiting for the sirens just to hear your voice when you call
We have limited time on this spinning giant ball
It’s blue - I’d love to be with you
Being you
Be with you
`,
};
