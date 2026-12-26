# recipes

personal recipe book build with eleventy for use in my old kindle in the kitchen

Recipes are read live in the browser from the public API of https://food.meme.ar
(`assets/mealie.js`). Only public recipes show up.

Mealie does not send CORS headers itself, so whatever sits in front of it must add this
to responses under `/api/explore/`:

    Access-Control-Allow-Origin: https://recipes.meme.ar

The files in `recipes/` are no longer built.
