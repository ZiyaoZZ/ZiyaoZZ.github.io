{% assign paths = site.static_files | map: "path" %}
{% assign formats = "png,jpg,jpeg,webp,svg" | split: "," %}
<div class="papers">
{% for group in site.data.publications.groups %}
  <h2 id="{{ group.heading | slugify }}">{{ group.heading | escape }}</h2>
  {% assign year = nil %}
  {% for paper in group.papers %}
    {% if paper.year != year %}
      {% assign year = paper.year %}
      <h3 id="{{ year }}">{{ year }}</h3>
    {% endif %}
    {% assign base = "/assets/img/publications/" | append: paper.figure %}
    {% assign mp4 = base | append: ".mp4" %}
    {% assign webm = base | append: ".webm" %}
    {% assign image = nil %}
    {% for format in formats %}
      {% assign path = base | append: "." | append: format %}
      {% if paths contains path %}
        {% assign image = path %}
        {% break %}
      {% endif %}
    {% endfor %}
    {% assign url = paper.pdf | default: paper.preprint %}
    <article class="paper">
      <div class="paper-media">
        {% if paper.method %}<span class="paper-method">{{ paper.method | escape }}</span>{% endif %}
        {% if paths contains mp4 or paths contains webm %}
          <video class="paper-figure" autoplay playsinline muted loop
                 aria-label="{{ paper.alt | default: paper.title | escape }}"
                 {% if image %}poster="{{ image | relative_url }}"{% endif %}>
            {% if paths contains mp4 %}<source src="{{ mp4 | relative_url }}" type="video/mp4">{% endif %}
            {% if paths contains webm %}<source src="{{ webm | relative_url }}" type="video/webm">{% endif %}
          </video>
        {% elsif image %}
          <a class="paper-figure" href="{{ image | relative_url }}">
            <img loading="lazy" src="{{ image | relative_url }}" alt="{{ paper.alt | default: paper.title | escape }}">
          </a>
        {% else %}
          <div class="paper-label" aria-hidden="true">{{ paper.badge | escape }}</div>
        {% endif %}
      </div>
      <div>
        <h4>{% if url %}<a href="{{ url | escape }}">{{ paper.title | escape }}</a>{% else %}{{ paper.title | escape }}{% endif %}</h4>
        <div>{{ paper.authors | markdownify | remove: '<p>' | remove: '</p>' }}</div>
        {% if paper.equal_contribution %}<div class="paper-note">† indicates co–first authors</div>{% endif %}
        {% if paper.venue %}<em>{{ paper.venue | escape }}</em>{% endif %}
        {% if url %}
          <div class="paper-links">
            {% if paper.pdf %}<a href="{{ paper.pdf | escape }}">PDF</a>{% endif %}
            {% if paper.preprint %}<a href="{{ paper.preprint | escape }}">Preprint</a>{% endif %}
          </div>
        {% endif %}
      </div>
    </article>
  {% endfor %}
{% endfor %}
</div>
