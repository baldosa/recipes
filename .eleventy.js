module.exports = function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy("assets");
  eleventyConfig.addFilter("jsonify", function (value) {
    const seen = new WeakSet();
    return JSON.stringify(value, (key, val) => {
      if (typeof val === "object" && val !== null) {
        if (seen.has(val)) {
          return "[Circular]";
        }
        seen.add(val);
      }
      return val;
    }, 2);
  });
  eleventyConfig.addFilter("fontSize", (qty) => {
    if (qty <= 2) return '.72rem';
    if (qty <= 6) return '.92rem';
    if (qty <= 12) return '1.15rem';
    return '1.42rem';
  });
  eleventyConfig.addCollection("recipe", function (collectionApi) {
    return collectionApi.getFilteredByGlob("recipes/*.md");
  });
  eleventyConfig.addCollection("ingredients", function (collectionApi) {
    const recipes = collectionApi.getFilteredByGlob("recipes/*.md");
    const map = {};

    for (const recipe of recipes) {
      const ingredients = recipe.data.ingredients || [];
      for (const ingredient of ingredients) {
        const key = ingredient.name.toLowerCase().trim();
        if (!map[key]) map[key] = { label: ingredient.name, recipes: [], qty: 0 };
        map[key].recipes.push({
          title: recipe.data.title,
          url: recipe.url,
          fileSlug: recipe.fileSlug
        });
        map[key].qty++;
      }
    }

    return map;
  });

  return {
    dir: {
      input: ".",
      output: "_site"
    }
  };
};