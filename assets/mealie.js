// Reads recipes live from Mealie's public API.
// ES5 and XMLHttpRequest on purpose: this has to run on an old Kindle.
(function () {
  var API = "https://food.meme.ar/api/explore/groups/home/recipes";
  var app = document.getElementById("app");

  function get(path, done) {
    var xhr = new XMLHttpRequest();
    xhr.open("GET", API + path);
    xhr.onload = function () {
      if (xhr.status !== 200) return fail(xhr.status === 404 ? "Recipe not found." : "Mealie returned " + xhr.status + ".");
      try { done(JSON.parse(xhr.responseText)); } catch (e) { fail("Could not show this page."); throw e; }
    };
    xhr.onerror = function () { fail("Could not reach Mealie."); };
    xhr.send();
  }

  function fail(message) {
    app.textContent = message;
  }

  // Recipe text goes in as text nodes only, never as HTML.
  function el(tag, className, children) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    [].concat(children == null ? [] : children).forEach(function (child) {
      if (child === null || child === "") return;
      node.appendChild(typeof child === "object" ? child : document.createTextNode(String(child)));
    });
    return node;
  }

  function link(href, text, className) {
    var a = el("a", className, text);
    a.href = href;
    return a;
  }

  function show(title, nodes) {
    if (title) document.title = title;
    app.textContent = "";
    nodes.forEach(function (node) { if (node) app.appendChild(node); });
  }

  function param(name) {
    var match = new RegExp("[?&]" + name + "=([^&]*)").exec(location.search);
    return match ? decodeURIComponent(match[1]) : "";
  }

  function recipeUrl(slug) { return "/recipe/?r=" + encodeURIComponent(slug); }

  function all(done) {
    get("?perPage=-1", function (data) {
      done(data.items.sort(function (a, b) { return a.name.localeCompare(b.name); }));
    });
  }

  function recipeList(recipes) {
    return el("ul", "recipe-list", recipes.map(function (r) {
      return el("li", "recipe-items", link(recipeUrl(r.slug), r.name));
    }));
  }

  function ingredient(item) {
    var sub = item.referencedRecipe;
    var food = item.food && item.food.name;
    var name = food ? food + (item.note ? ", " + item.note : "") : sub ? sub.name : item.display;
    var qty = food || sub ? [item.quantity || "", item.unit ? item.unit.name : ""].join(" ").trim() : "";
    return { name: name, qty: qty, key: (food || (sub ? sub.name : item.display) || "").toLowerCase().trim(), slug: sub && sub.slug };
  }

  function section(label) { return el("div", "section-label", label); }

  var pages = {
    index: function () {
      all(function (recipes) {
        show(null, [el("div", "title", "Recipes"), recipeList(recipes)]);
      });
    },

    recipe: function () {
      get("/" + encodeURIComponent(param("r")), function (r) {
        var meta = [
          ["Prep", r.prepTime],
          ["Cooking", r.performTime || r.cookTime],
          ["Total", r.totalTime],
          ["Serves", r.recipeServings || r.recipeYield]
        ].filter(function (cell) { return cell[1]; }).map(function (cell) {
          return el("div", "meta-cell", [el("span", "val", cell[1]), el("span", "lbl", cell[0])]);
        });

        var ingredients = [];
        r.recipeIngredient.forEach(function (item, i) {
          var ing = ingredient(item);
          if (item.title) ingredients.push(el("li", null, el("strong", null, item.title)));
          ingredients.push(el("li", i % 2 ? "" : "odd", [
            el("span", "ing-name", ing.slug ? link(recipeUrl(ing.slug), ing.name, "subrecipe-link") : ing.name),
            el("span", "ing-qty", ing.qty)
          ]));
        });

        var steps = r.recipeInstructions.map(function (step, i) {
          return el("li", "step", [el("span", "step-num", i + 1), el("p", "step-text", step.text)]);
        });

        show(r.name, [el("article", null, [
          el("div", "title", r.name),
          r.tags.length ? el("div", "tags", ["Tags: "].concat(r.tags.map(function (t) {
            return el("span", "tag", link("/tags/?t=" + encodeURIComponent(t.slug), t.name));
          }))) : null,
          r.description ? el("p", "description", r.description) : null,
          meta.length ? el("div", "meta-row", meta) : null,
          section("Ingredients"),
          el("ul", "ingredient-list", ingredients),
          el("hr", "divider"),
          section("Steps"),
          el("ol", "steps-list", steps),
          r.notes.length ? el("div", "tip-box", r.notes.map(function (n) {
            return el("p", null, [n.title ? n.title + ": " : "", n.text]);
          })) : null,
          /^https?:\/\//.test(r.orgURL || "") ? el("div", "source", ["Source: ", link(r.orgURL, r.orgURL)]) : null
        ])]);
      });
    },

    tags: function () {
      var wanted = param("t");
      all(function (recipes) {
        var tags = {};
        recipes.forEach(function (r) {
          r.tags.forEach(function (t) {
            var tag = tags["$" + t.slug] || (tags["$" + t.slug] = { name: t.name, slug: t.slug, recipes: [] });
            tag.recipes.push(r);
          });
        });
        if (wanted) {
          var found = tags["$" + wanted];
          return show("Tagged: " + wanted, [el("div", "title", "Tagged: " + (found ? found.name : wanted)), recipeList(found ? found.recipes : [])]);
        }
        show(null, [el("div", "title", "Tags"), el("ul", "recipe-list", Object.keys(tags).sort().map(function (key) {
          var tag = tags[key];
          return el("li", null, link("/tags/?t=" + encodeURIComponent(tag.slug), tag.name + " (" + tag.recipes.length + ")", "recipe-items"));
        }))]);
      });
    },

    ingredients: function () {
      var wanted = param("i");
      all(function (recipes) {
        // ponytail: one request per recipe, since the list has no ingredients. Cache if the book gets big.
        var full = [];
        var left = recipes.length;
        if (!left) return render();
        recipes.forEach(function (r, i) {
          get("/" + encodeURIComponent(r.slug), function (data) {
            full[i] = data;
            if (--left === 0) render();
          });
        });

        function render() {
          var found = {};
          full.forEach(function (r) {
            r.recipeIngredient.forEach(function (item) {
              var key = ingredient(item).key;
              if (!key) return;
              var entry = found["$" + key] || (found["$" + key] = { key: key, recipes: [] });
              if (entry.recipes.indexOf(r) === -1) entry.recipes.push(r);
            });
          });

          if (wanted) {
            var used = found["$" + wanted] ? found["$" + wanted].recipes : [];
            return show(wanted, [
              el("h1", null, wanted),
              el("p", null, "Used in " + used.length + (used.length === 1 ? " recipe" : " recipes")),
              recipeList(used),
              link("/ingredients/", "← All ingredients")
            ]);
          }
          show(null, [el("div", "cloud-wrap", el("div", "cloud", Object.keys(found).sort().map(function (k) {
            var entry = found[k];
            var qty = entry.recipes.length;
            var a = link("/ingredients/?i=" + encodeURIComponent(entry.key), entry.key + " (" + qty + ")", "tag");
            a.style.fontSize = qty <= 2 ? ".72rem" : qty <= 6 ? ".92rem" : qty <= 12 ? "1.15rem" : "1.42rem";
            return a;
          })))]);
        }
      });
    }
  };

  pages[app.getAttribute("data-page")]();
})();
