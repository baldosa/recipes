module.exports = function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy("assets");
  // Recipes now come from Mealie (assets/mealie.js). These files are kept for importing.
  eleventyConfig.ignores.add("recipes/**");

  return {
    dir: {
      input: ".",
      output: "_site"
    }
  };
};
