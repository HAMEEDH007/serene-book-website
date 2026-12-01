from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Book, Chapter, Review, User
from app.security import hash_password


SEED_BOOKS = [
    {
        "slug": "stillness-in-the-cedar-grove",
        "title": "Stillness in the Cedar Grove",
        "subtitle": "Letters on Attention, Patience, and Quiet Work",
        "author": "Aarav Deshmukh",
        "genre": "Mindfulness",
        "isbn": "978-81-94012-11-4",
        "page_count": 216,
        "published_year": 2025,
        "cover_palette": "sage",
        "physical_price_paise": 54900,
        "digital_price_paise": 24900,
        "stock_quantity": 28,
        "is_featured": True,
        "description": (
            "Composed over four monsoon seasons in the foothills of Himachal, these essays invite "
            "readers to reclaim unhurried attention from a noisy world. Through tactile observations "
            "of cedar rain, morning tea, and deliberate craft, Deshmukh offers a gentle blueprint "
            "for living with clarity."
        ),
        "chapters": [
            (
                "The Geometry of Dawn",
                7,
                True,
                """## Before the First Bell

At five in the morning, before the valley buses wake and long before a screen illuminates a desk, the cedar grove keeps an older measure of time. Mist does not hurry across a ridge; it settles into the hollows of bark and waits for warmth to lift it.

> "Attention is not a muscle we clench. It is a doorway we remember to leave unlatched."

Most of our exhaustion does not come from the weight of our tasks. It comes from splitting every hour into twelve tiny fragments, each demanding a reaction before the previous thought has finished settling. When you step onto cool stone in the early light, you notice that silence is never empty—it is simply spacious enough for small truths to become audible again.

### Practicing Unhurried Observation

Try giving the first twenty minutes of your day to something that cannot refresh, notify, or score you. Watch steam rise off a brass cup. Read four pages of prose slowly enough to hear the cadence of every comma. Over a single week, the mind learns that urgency is rarely the same thing as importance.""",
            ),
            (
                "Monsoon Architecture",
                8,
                False,
                """## Shelter Built for Listening

When the July rains arrive in earnest, tin roofs turn every cloudburst into percussion. Yet inside a stone-walled room with deep timber eaves, the downpour softens into a steady low chord. Good rooms—like good habits—are designed to absorb weather rather than fight it.

In our digital workspaces, we rarely build eaves. Every message arrives at full volume, as if a passing drizzle and a landslide deserved identical sirens. Learning to design quiet margins into your calendar is an act of architectural kindness toward your future self.

### Three Margins to Guard

1. **A morning buffer** before opening correspondence.
2. **A single-thread afternoon** where only one notebook or project sits open.
3. **An evening dusk ritual** that closes the day with gratitude rather than scrolling.""",
            ),
            (
                "Notes on Imperfect Craft",
                6,
                False,
                """## The Carpenter's Shaving

Old cedar planes leave thin, translucent curls on the workshop floor. No carpenter asks every shaving to be identical; the goal is a true edge on the beam. Yet when people begin writing, painting, or building software, they often discard rough drafts before the wood has even warmed under the blade.

Mastery is less dramatic than we imagine. It is returning to the bench on Tuesday when Monday felt clumsy, trusting that small honest strokes accumulate into form.""",
            ),
            (
                "Walking Back Down the Ridge",
                7,
                False,
                """## Carrying Quiet into the City

Retreat is easy on a mountain path; the real test begins at the crowded station platform. Stillness is only worthwhile if it becomes portable—something you carry into traffic, deadlines, and difficult conversations.

Remember that you can pause for one full breath before answering any question. In that small cedar-scented second, you choose your tone rather than inheriting the room's hurry.""",
            ),
        ],
    },
    {
        "slug": "the-cartographer-of-forgotten-rivers",
        "title": "The Cartographer of Forgotten Rivers",
        "subtitle": "A Novel of Memory, Maps, and Monsoon Journeys",
        "author": "Meera Krishnan",
        "genre": "Literary Fiction",
        "isbn": "978-81-94012-18-3",
        "page_count": 324,
        "published_year": 2025,
        "cover_palette": "indigo",
        "physical_price_paise": 62500,
        "digital_price_paise": 29900,
        "stock_quantity": 19,
        "is_featured": True,
        "description": (
            "When archivist Devika inherits her grandfather's brass compass and forty hand-inked river "
            "charts in Kochi, she sets out to trace a vanished tributary across southern India—uncovering "
            "an unforgettable story of endurance, family secrets, and water's long memory."
        ),
        "chapters": [
            (
                "Brass, Ink, and Salt Air",
                9,
                True,
                """## The Trunk Under the Staircase

The monsoon had already darkened the teak shutters of Fort Kochi when Devika lifted the latch on her grandfather's map chest. Inside lay rolls of linen-backed vellum smelling faintly of clove oil and river silt.

Along the margin of the oldest chart, written in a steady fountain-pen hand, was a single note: *Every river remembers its original bed, even after concrete forgets.*

Devika unrolled the parchment across the dining table, weighting its corners with ceramic teacups. There, winding blue between familiar coastal towns, was a slender estuary named **Neelathara**—a waterway absent from every modern municipal survey.""",
            ),
            (
                "The Ferryman's Ledger",
                8,
                False,
                """## Crossing at Dusk

At the edge of the backwaters, old Joseph still kept a wooden vallam moored beside a leaning coconut palm. When Devika showed him a photograph of the linen map, his eyes narrowed—not with confusion, but recognition.

"Before the causeway," he said softly, "we used to carry pepper and jasmine down that bend before sunrise. The water didn't vanish. People just stopped calling it by its name." """,
            ),
            (
                "Silt and Silverplate",
                10,
                False,
                """## Letters from 1968

Inside a folded envelope tucked behind the survey logs, Devika discovered three unsent letters addressed to a botanist in Mysuru. Together, they revealed why her grandfather had hidden the final chart: not out of shame, but to protect a grove of wild mangroves from industrial dredging.""",
            ),
            (
                "Where the Tributary Returns",
                8,
                False,
                """## First Rain on the Canal

By October, community elders and young hydrologists stood ankle-deep beside the cleared stone sluice. When the lock lifted, cool brackish water slipped back along the ancient bend—proof that patience, once mapped, can still reshape the land.""",
            ),
        ],
    },
    {
        "slug": "letters-to-a-quiet-morning",
        "title": "Letters to a Quiet Morning",
        "subtitle": "Poems & Vignettes for Slow Living",
        "author": "Kabir Sen",
        "genre": "Poetry",
        "isbn": "978-81-94012-24-4",
        "page_count": 148,
        "published_year": 2024,
        "cover_palette": "terracotta",
        "physical_price_paise": 39900,
        "digital_price_paise": 17900,
        "stock_quantity": 35,
        "is_featured": True,
        "description": (
            "Fifty-two delicate poems and prose vignettes celebrating cardamom tea, window light, "
            "handwritten postcards, and the small mercies hidden inside ordinary weekdays."
        ),
        "chapters": [
            (
                "Tea Steam on the Sill",
                5,
                True,
                """## I. Window Light at Seven

Sunlight arrives without knocking,  
folding itself across the floorboards  
like an old cotton shawl  
someone left behind for warmth.

You do not have to earn the morning.  
Even the sparrow on the copper wire  
sings before it checks the weather.""",
            ),
            (
                "Postcards Never Mailed",
                6,
                False,
                """## II. Blue Stamp, Blank Reverse

Sometimes a poem is simply a postcard you wrote to a friend five years too late—and yet writing it still straightens something crooked inside your chest.""",
            ),
            (
                "The Art of Half-Empty Shelves",
                5,
                False,
                """## III. Breathing Room

Leave space between the books on your shelf so a stranger's gift has somewhere welcoming to rest.""",
            ),
            (
                "Lanterns Before Sleep",
                6,
                False,
                """## IV. Closing the Curtain

Put down the unfinished ledger. Tomorrow will have hands of its own.""",
            ),
        ],
    },
    {
        "slug": "the-stoic-gardener",
        "title": "The Stoic Gardener",
        "subtitle": "Ancient Wisdom for Rooted Modern Resilience",
        "author": "Rohan Kulkarni",
        "genre": "Philosophy",
        "isbn": "978-81-94012-31-2",
        "page_count": 244,
        "published_year": 2025,
        "cover_palette": "moss",
        "physical_price_paise": 47900,
        "digital_price_paise": 22900,
        "stock_quantity": 22,
        "is_featured": True,
        "description": (
            "Bridging Marcus Aurelius, Epictetus, and practical botany, Kulkarni reveals why tending "
            "soil teaches emotional steadiness far better than abstract theory."
        ),
        "chapters": [
            (
                "Soil Is Not Indifferent",
                7,
                True,
                """## Tending What Is Yours to Tend

A gardener never shouts at frost for arriving in January. They cover the tender roots, sharpen the shears, and accept the season as it stands. In the same spirit, Stoic philosophy asks us to divide every worry cleanly in two: what belongs to our own choices, and what belongs to the weather.""",
            ),
            (
                "Pruning Without Regret",
                7,
                False,
                """## Energy Follows What You Cut

Overgrown branches look generous from afar, yet they starve the fruit at the core. Saying a calm, respectful *no* to misaligned commitments is how a life stays vigorous.""",
            ),
            (
                "Roots in Dry Months",
                8,
                False,
                """## Invisible Growth

When summer bakes the courtyard, deep roots quietly search further down. Difficult quarters at work or in life often build strength that only becomes visible next spring.""",
            ),
            (
                "Harvest and Humility",
                6,
                False,
                """## Sharing the Basket

No seed owes all its growth to the planter alone; sun, rain, and soil carry half the credit.""",
            ),
        ],
    },
    {
        "slug": "architecture-of-soft-light",
        "title": "Architecture of Soft Light",
        "subtitle": "Designing Calm Spaces, Paper, and Everyday Rituals",
        "author": "Nandini Rao",
        "genre": "Design & Craft",
        "isbn": "978-81-94012-39-8",
        "page_count": 268,
        "published_year": 2026,
        "cover_palette": "ochre",
        "physical_price_paise": 69900,
        "digital_price_paise": 34900,
        "stock_quantity": 14,
        "is_featured": False,
        "description": (
            "An illustrated-in-words exploration of courtyards, lime plaster, warm typography, "
            "and why physical environments silently shape how deeply we think and rest."
        ),
        "chapters": [
            (
                "Why Harsh Glare Exhausts the Mind",
                8,
                True,
                """## Bounced Daylight

Walk into a traditional veranda at noon and notice how your shoulders drop. The light is never aimed straight into your eyes; it washes softly across lime-washed walls and terracotta tiles first. Digital interfaces and modern desks often forget this ancient mercy.""",
            ),
            (
                "The Tactile Weight of Paper",
                7,
                False,
                """## Grain, Margin, and Breath

Generous margins on a page are not wasted paper—they are the resting places where your eyes pause between thoughts.""",
            ),
            (
                "Soundscapes of Wood and Clay",
                7,
                False,
                """## Acoustic Calm

Natural materials soften sharp echoes the way empathy softens tense rooms.""",
            ),
            (
                "One Quiet Corner",
                6,
                False,
                """## Designing a Reading Nook

You do not need a mansion to build a sanctuary: a single firm chair, a warm reading lamp, and a small shelf of beloved books will transform any apartment.""",
            ),
        ],
    },
    {
        "slug": "conversations-with-the-night-sky",
        "title": "Conversations with the Night Sky",
        "subtitle": "Wonder, Astronomy, and Our Place Among Stars",
        "author": "Dr. Vikramaditya Bose",
        "genre": "Science & Wonder",
        "isbn": "978-81-94012-45-9",
        "page_count": 292,
        "published_year": 2025,
        "cover_palette": "slate",
        "physical_price_paise": 58900,
        "digital_price_paise": 27900,
        "stock_quantity": 17,
        "is_featured": False,
        "description": (
            "From Hanle's high-altitude observatory in Ladakh to backyard stargazing, astrophysicist "
            "Bose weaves crisp science with lyrical awe for curious minds."
        ),
        "chapters": [
            (
                "Starlight Older Than Continents",
                8,
                True,
                """## Looking Backward in Time

Every photon reaching your retina from the Andromeda galaxy began its journey before human language existed. When you step outside at midnight and tilt your chin upward, you are not merely looking out—you are looking deep into history.""",
            ),
            (
                "Dark Skies of Ladakh",
                9,
                False,
                """## At Four Thousand Meters

Above the treeline in Hanle, the Milky Way casts a faint silver shadow across dry gravel.""",
            ),
            (
                "The Patience of Telescopes",
                7,
                False,
                """## Collecting Faint Light

Great discoveries rarely arrive in flashes; they emerge from hours of steady exposure.""",
            ),
            (
                "Pale Blue Sanctuary",
                7,
                False,
                """## Returning to Earth

Astronomy humbles our anxieties and makes every shared kindness on this small planet feel luminous.""",
            ),
        ],
    },
    {
        "slug": "notes-from-an-inkwell",
        "title": "Notes from an Inkwell",
        "subtitle": "Essays on Slow Writing, Journals, and Creative Courage",
        "author": "Ananya Chatterjee",
        "genre": "Essays",
        "isbn": "978-81-94012-52-7",
        "page_count": 196,
        "published_year": 2024,
        "cover_palette": "plum",
        "physical_price_paise": 44900,
        "digital_price_paise": 19900,
        "stock_quantity": 24,
        "is_featured": False,
        "description": (
            "Twelve candid, luminous essays on keeping commonplace books, overcoming perfectionism, "
            "and discovering an authentic voice without chasing algorithms."
        ),
        "chapters": [
            (
                "The First Blank Page",
                6,
                True,
                """## Why We Hesitate to Begin

A pristine notebook carries an intimidating polish, as though only finished wisdom were allowed inside. The cure is simple: ruin page one intentionally with an honest, messy list of things you wonder about.""",
            ),
            (
                "Commonplace Books",
                7,
                False,
                """## Collecting Sentences Like Seeds

Keep a small pocket notebook for lines that stop you mid-paragraph—reading becomes twice as rich when you converse back.""",
            ),
            (
                "Writing Without an Audience",
                6,
                False,
                """## Private Clarity First

Not every thought needs to become content; some ideas grow stronger in private.""",
            ),
            (
                "Revision as Listening",
                7,
                False,
                """## Reading Aloud

When you read your draft aloud, every awkward cadence reveals itself kindly.""",
            ),
        ],
    },
    {
        "slug": "walking-the-nilgiri-trails",
        "title": "Walking the Nilgiri Trails",
        "subtitle": "Field Notes from Cloud Forests and Tea Valleys",
        "author": "Siddharth Menon",
        "genre": "Nature Writing",
        "isbn": "978-81-94012-60-2",
        "page_count": 254,
        "published_year": 2025,
        "cover_palette": "sage",
        "physical_price_paise": 52900,
        "digital_price_paise": 25900,
        "stock_quantity": 12,
        "is_featured": False,
        "description": (
            "A naturalist's lyrical chronicle of shola grasslands, whistling thrushes, mist-draped peaks, "
            "and the quiet ecological wisdom of the Western Ghats."
        ),
        "chapters": [
            (
                "Blue Haze Over Shola",
                8,
                True,
                """## Where Grassland Meets Cloud

In the high Nilgiris, ancient stunted forests shelter inside sheltered folds of rolling grass. Step out of the wind into a shola canopy and the air immediately cools by five degrees, perfumed with damp moss and wild pepper.""",
            ),
            (
                "Birdsong at Mist-Rise",
                7,
                False,
                """## Listening Without Binoculars

Before spotting a feather, learn to recognize the valley by ear.""",
            ),
            (
                "Streams Beneath the Tea",
                8,
                False,
                """## Watersheds of the South

Every cup of morning tea begins as cloud droplets combed from mountain leaves.""",
            ),
            (
                "Leaving Only Footprints",
                6,
                False,
                """## Stewardship of Wild Edges

Loving a landscape means learning how to visit lightly.""",
            ),
        ],
    },
    {
        "slug": "the-tea-merchants-daughter",
        "title": "The Tea Merchant's Daughter",
        "subtitle": "A Historical Saga of Darjeeling and Quiet Ambition",
        "author": "Priya Sengupta",
        "genre": "Literary Fiction",
        "isbn": "978-81-94012-67-1",
        "page_count": 356,
        "published_year": 2024,
        "cover_palette": "umber",
        "physical_price_paise": 64900,
        "digital_price_paise": 31900,
        "stock_quantity": 4,  # Low stock sample for Admin inventory view!
        "is_featured": False,
        "description": (
            "Set amidst misty Darjeeling estates in 1922, young Tara challenges tradition to blend "
            "a first-flush harvest of rare subtlety—navigating family loyalty, betrayal, and self-discovery."
        ),
        "chapters": [
            (
                "First Flush in April",
                9,
                True,
                """## Silver Tips Before Noon

At six thousand feet, the Himalayan morning tasted of crisp pine and cold stone. Tara stood at the sorting table, rolling a single silver-tipped bud between thumb and forefinger, listening for the quiet snap that meant the leaf was ready.""",
            ),
            (
                "The Ledger Room",
                8,
                False,
                """## Ink and Heritage

Inside her father's mahogany office, shipping manifests told stories of London auctions and quiet mountain labor.""",
            ),
            (
                "Fog on the Ridge Road",
                9,
                False,
                """## An Unexpected Ally

When an early hailstorm threatened the eastern slope, help arrived from the rival garden across the gorge.""",
            ),
            (
                "Amber in the Porcelain Cup",
                8,
                False,
                """## Tasting Victory

True quality never shouts; it lingers gently on the palate long after the cup is set down.""",
            ),
        ],
    },
    {
        "slug": "gentle-algorithms-for-human-days",
        "title": "Gentle Algorithms for Human Days",
        "subtitle": "Calm Productivity Without Burnout",
        "author": "Nikhil Varma",
        "genre": "Mindfulness",
        "isbn": "978-81-94012-74-9",
        "page_count": 204,
        "published_year": 2026,
        "cover_palette": "indigo",
        "physical_price_paise": 48900,
        "digital_price_paise": 21900,
        "stock_quantity": 30,
        "is_featured": False,
        "description": (
            "A former software architect trades hustle culture for sustainable rhythms—showing how "
            "gentle constraints, weekly reviews, and offline evenings unlock deeper creativity."
        ),
        "chapters": [
            (
                "Why Throughput Is the Wrong Metric",
                7,
                True,
                """## Humans Are Not Servers

Software systems celebrate 99.99% utilization. Human minds do the opposite: when we run at full capacity without slack, curiosity vanishes and every small surprise feels like an emergency.""",
            ),
            (
                "The Three-Task Compass",
                6,
                False,
                """## Choosing Enough for Today

Write three meaningful commitments on an index card each morning—nothing more.""",
            ),
            (
                "Batching Noise",
                7,
                False,
                """## Protecting Deep Focus Windows

Check messages twice a day on purpose rather than forty times by reflex.""",
            ),
            (
                "Rest as a First-Class Citizen",
                6,
                False,
                """## Sustainable Years

Build a cadence you can joyfully keep for ten years, not ten frantic days.""",
            ),
        ],
    },
]


def seed_database(db: Session) -> None:
    """Populate initial demo users, curated books, chapters, and reviews if empty."""
    existing_books = db.scalar(select(func.count(Book.id))) or 0
    if existing_books > 0:
        return

    admin_user = User(
        name="Serene Curator",
        email="admin@serenebook.in",
        password_hash=hash_password("SereneAdmin!2026"),
        role="admin",
    )
    reader_user = User(
        name="Aanya Sharma",
        email="reader@serenebook.in",
        password_hash=hash_password("SereneReader!2026"),
        role="customer",
    )
    second_reader = User(
        name="Vikram Patel",
        email="vikram@serenebook.in",
        password_hash=hash_password("SereneReader!2026"),
        role="customer",
    )
    db.add_all([admin_user, reader_user, second_reader])
    db.flush()

    created_books: list[Book] = []
    for entry in SEED_BOOKS:
        book = Book(
            slug=entry["slug"],
            title=entry["title"],
            subtitle=entry["subtitle"],
            author=entry["author"],
            genre=entry["genre"],
            isbn=entry["isbn"],
            language="English",
            page_count=entry["page_count"],
            published_year=entry["published_year"],
            cover_image=f"/api/covers/{entry['slug']}.svg",
            cover_palette=entry["cover_palette"],
            physical_price_paise=entry["physical_price_paise"],
            digital_price_paise=entry["digital_price_paise"],
            stock_quantity=entry["stock_quantity"],
            is_featured=entry["is_featured"],
            is_published=True,
            description=entry["description"],
        )
        db.add(book)
        db.flush()

        for idx, (ch_title, mins, is_free, md) in enumerate(entry["chapters"], start=1):
            db.add(
                Chapter(
                    book_id=book.id,
                    chapter_number=idx,
                    title=ch_title,
                    reading_time_minutes=mins,
                    is_free_preview=is_free,
                    content_markdown=md.strip(),
                )
            )
        created_books.append(book)

    sample_reviews = [
        (reader_user.id, created_books[0].id, 5, "A balm for rushed mornings", "I read a chapter with my morning tea every day. The built-in Sepia reader feels just like fine cream paper."),
        (second_reader.id, created_books[0].id, 5, "Quietly transformative", "Ordered the hardcover for my bedside and keep the soft copy synced on my laptop."),
        (reader_user.id, created_books[1].id, 5, "Unforgettable atmosphere", "Meera Krishnan makes every river bend feel alive. Couldn't put it down."),
        (second_reader.id, created_books[2].id, 4, "Gentle and luminous", "Short, resonant poems worth revisiting on rainy evenings."),
        (reader_user.id, created_books[3].id, 5, "Grounded Stoicism", "Practical metaphors from gardening that actually stick during stressful workweeks."),
    ]
    for user_id, book_id, rating, title, comment in sample_reviews:
        db.add(
            Review(
                user_id=user_id,
                book_id=book_id,
                rating=rating,
                title=title,
                comment=comment,
            )
        )

    db.commit()
