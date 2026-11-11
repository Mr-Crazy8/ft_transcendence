ORM(Object-Relational Mapping):

    It is a technique that allows you to interact with a database using programming language objects instead of writing SQL queries manually.

    Without an ORM, you write SQL directly or any alt.
    With an ORM, you can use code in your programming language instead.

    The ORM translates your code into SQL and communicates with the database.

    Object → an instance of a class in your code.

    Relational → a database organized into tables, rows, and columns.

    Mapping → connecting objects and their properties to tables and columns.

    Why use an ORM?
    Advantages:

    Less repetitive SQL code.

    Easier integration between application code and databases.

    Often supports multiple database systems.

    Can help prevent SQL injection when used correctly.

    Disadvantages:

    Complex queries can be harder to optimize.

    Generated SQL may be inefficient if used incorrectly.

    You still need to understand databases and SQL.

    In simple terms: An ORM is a bridge between your programming language and your database. It lets you work with database records as objects rather than writing SQL for every operation.

ASGI server??


"pip install" downloads and installs Python packages (libraries) so you can use them in your code.

pip install fastapi uvicorn sqlalchemy asyncpg psycopg2-binary  psycopg:

fastapi — Builds APIs in Python.

uvicorn — Runs your FastAPI application as a web server.

sqlalchemy — Connects to databases and manages queries using Python.

asyncpg — Async PostgreSQL driver for fast, non-blocking database access.

psycopg2-binary — PostgreSQL driver for synchronous database access.

In short: FastAPI builds the API, Uvicorn runs it, SQLAlchemy manages database operations, and the last two connect to PostgreSQL using different approaches.



// using Async or not :
- Async → Best when handling many requests simultaneously or when your app spends time waiting for the database.

- Normal (sync) → Simpler and perfectly fine for small or medium apps.

The key difference isn't the amount of data, but how many tasks your app can handle while waiting for the database.

// create_engine:
create_engine(url, **kwargs) -> Engine

Add pool_pre_ping=True to create_engine so dead connections are replaced automatically.
url — Required
Specifies which database to connect to and the connection details.

and the second params , check the man

// sessionmaker:
sessionmaker(bind=None, class_=Session, autoflush=True, expire_on_commit=True, info=None, **kw) -> sessionmaker

Parameters

bind: Connects sessions to your database engine.

autoflush: Automatically sends pending changes to the database before certain queries.

expire_on_commit: Expires ORM objects after a commit, so their attributes can be refreshed from the database.

class_: Specifies the session class to use.

info: Stores custom information associated with sessions.

**kw: Passes additional configuration options to sessions.

sessionmaker() creates a factory that produces database sessions.


alt to Base = DeclarativeBase()
class Base(DeclarativeBase):
    pass




npm create vite@latest frontend
npm install react-router-dom



LAYOUT:    flex | flex-col | grid | items-center | justify-between | justify-center | gap-N
SPACING:   p-N | px-N | py-N | m-N | mt-N | mb-N | space-x-N | space-y-N
COLORS:    bg-COLOR | text-COLOR | border-COLOR | hover:bg-COLOR
SIZE:      w-full | w-N | h-full | h-N | max-w-SIZE | min-h-screen
TEXT:      text-sm/lg/xl/2xl | font-bold | text-center | font-serif | font-sans
BORDER:    border | border-2 | rounded | rounded-lg | rounded-full
RESPONSIVE: PREFIX:CLASS (md:flex, lg:text-lg) where PREFIX = sm/md/lg/xl