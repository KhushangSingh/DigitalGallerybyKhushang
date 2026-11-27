# Digital Gallery by Khushang Singh

An Astro and Node portfolio with a view-only 3D gallery at `/` and an owner-only editing studio at `/studio/`.

## Use Portfolio Studio

Sign in with your owner email code. Create, duplicate, show or hide, and reorder books. Choose a cover or upload your own, pick a spine color, add and reorder images, replace artwork, and frame each page with drag, zoom, and rotation. Open **Bookshelf settings** to change the display name, intro, tabletop, and default lighting.

**Save draft** keeps edits private. **Preview saved draft** opens the gallery as it will look after publication. **Publish to gallery** updates the public shelf without a rebuild. Hidden books stay available for editing and can be brought back by making them visible and publishing again. Newly uploaded artwork is converted to WebP on the server and becomes publicly accessible only while it is used by the published gallery. Images already shipped as public files remain accessible at their existing URLs.

## Connect Supabase once

1. Create a Supabase project for ArtProfile and apply [the studio migration](supabase/migrations/202611260001_artprofile_studio.sql) in the SQL Editor. The studio uses the publishable key and database ownership policies for authentication, drafts, and artwork. The existing bookshelf is automatically used as the initial draft.
2. In Supabase Auth, create and confirm your owner account and turn off public sign-ups and anonymous sign-ins. Copy that user's UUID. Register the user in the SQL Editor with the following statement after replacing the placeholder.

   ```sql
   insert into public.art_profile_owner (id, user_id)
   values (1, 'REPLACE-WITH-YOUR-SUPABASE-USER-UUID');
   ```

3. Configure custom SMTP and set the Auth email template to display `{{ .Token }}` so sign-in sends a six-digit code. Set the Supabase Site URL to your ArtProfile address. For a local test use `http://localhost:4323`.
4. Copy [.env.example](.env.example) to `.env` and configure the ArtProfile Supabase URL, publishable key, and site origin. Enable `ARTPROFILE_REQUIRE_STUDIO=true` when the production studio is configured.

## Deploy on Vercel

Import this repository in Vercel. Use the Astro framework preset, the repository root, Node.js 24, `npm ci` to install dependencies and `npm run build` to build. The adapter generates the Vercel deployment output automatically. Vercel serves the artwork bundled with the repository from its CDN and runs the gallery and studio routes as Node.js functions.

For the studio, add `ARTPROFILE_SUPABASE_URL`, `ARTPROFILE_SUPABASE_PUBLISHABLE_KEY` and `ARTPROFILE_REQUIRE_STUDIO=true` to the Production environment. Use ArtProfile’s Supabase project. Set `ARTPROFILE_SITE_URL` to the HTTPS origin of the production deployment once Vercel assigns it. Use that same origin as the Site URL in ArtProfile’s Supabase Auth settings. Choose a Vercel Function region near the Supabase project.

Verify the public gallery at `/` and sign in as the owner at `/studio/`. Try uploading a representative artwork file, preview the draft and verify that publishing updates the public gallery. On Vercel, the studio compresses supported larger images to WebP in the browser before uploading them. For a large format your browser cannot decode, export it as JPEG, PNG or WebP first.

## Run locally

Use `npm ci` to install dependencies, `npm run dev` to start the local dev server at [localhost:4323](http://localhost:4323/), or `npm run build` followed by `npm start` to test the production Node build. Use `npm run astro -- dev stop` to stop the background dev server. With both Supabase variables blank, the public bookshelf uses the existing bundled catalog and the studio displays a setup message.

The site continues to convert source artwork in `public/artworks/` and `public/book-covers/` to WebP when it builds. Studio uploads are stored as WebP in the portfolio's storage bucket and need no new source-file entries. When the server cannot decode a file that your browser supports, the studio converts it in the browser first and sends the WebP for server validation.

  
## Sound recordings

Book sounds use public-domain recordings from [Freesound](https://freesound.org/people/mateusboga/sounds/614081/) and BigSoundBank ([cover closure](https://bigsoundbank.com/closed-book-1-s1410.html), [page turn](https://bigsoundbank.com/pages-that-turn-9-s2216.html) and [heavy page](https://bigsoundbank.com/great-page-that-turns-1-s0362.html)).
