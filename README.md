# Digital Gallery by Khushang Singh

ArtProfile is a public 3D gallery at `/` with an owner-only studio at `/studio/`. Vercel hosts the website and studio API. MongoDB Atlas stores the draft, published gallery, uploaded artwork and private studio sessions.

## Connect MongoDB Atlas

1. Create or link an Atlas cluster through Vercel’s [MongoDB Atlas integration](https://vercel.com/marketplace/mongodbatlas/atlas). For a manual connection, create a database user with `readWrite` on the gallery database, permit network access for the deployment and copy the Atlas driver connection string.
2. Run `npm run studio:credentials` locally. Save the generated studio password in your password manager. Copy the separate hash value into `ARTPROFILE_OWNER_PASSWORD_HASH`. Generating a new password and deploying its hash invalidates old studio sessions.
3. Set these server-side values in Vercel’s **Production** environment. Keep the MongoDB connection string and password hash out of Git.

   | Variable | Value |
   | --- | --- |
   | `MONGODB_URI` | Atlas connection string. The Vercel integration can supply it. |
   | `ARTPROFILE_MONGODB_DATABASE` | Database name. Defaults to `artprofile`. |
   | `ARTPROFILE_OWNER_PASSWORD_HASH` | Hash generated in step 2. |
   | `ARTPROFILE_SITE_URL` | Production origin, for example `https://digitalsbykhushangsingh.vercel.app`. |

4. Deploy the project. Use the Astro preset, the repository root, Node.js 24, `npm ci` and `npm run build`. Keep the output directory at the preset default. Choose a Vercel Function region near the Atlas cluster.

MongoDB creates the collections and studio indexes as the app uses them. The bundled portfolio is shown on a fresh database. Existing ArtProfile drafts and publications from your previous database remain in that database until moved separately.

## Use the portfolio studio

Open `/studio/` and sign in using the generated password. Create or reorder books, customize covers, upload artwork and frame individual pages. **Save draft** keeps changes private. **Preview saved draft** shows the draft privately. **Publish to gallery** updates the public shelf. Uploaded artwork becomes accessible from its public URL only when referenced by a published book.

Prepare still `.webp` files before uploading. Each image must be at most 4 MiB and 40 megapixels. The server checks the file and saves its original bytes. The bundled gallery uses WebP assets in the repository.

## Run locally

Copy `.env.example` to `.env` and set your MongoDB URI and studio password hash to use the editor. With no MongoDB URI the public site shows the bundled gallery. Run `npm ci` and `npm run dev` to open the development site at [localhost:4323](http://localhost:4323/). Use `npm run build` followed by `npm start` to test the production Node build. Use `npm run astro -- dev stop` to stop the background development server.

## Sound recordings

Book sounds use public-domain recordings from [Freesound](https://freesound.org/people/mateusboga/sounds/614081/) and BigSoundBank ([cover closure](https://bigsoundbank.com/closed-book-1-s1410.html), [page turn](https://bigsoundbank.com/pages-that-turn-9-s2216.html) and [heavy page](https://bigsoundbank.com/great-page-that-turns-1-s0362.html)).
