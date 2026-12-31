---
layout: site
title: "Resume"
description: "Explore Richard C. Adleta’s interactive resume by role, project or skill. Watch the timeline or download the condensed or full resume in six formats."
social_description: "Watch my career in 30 seconds, follow a skill from one job to the next or download a copy of my resume."
---
{% assign viewer = 'https://resume.richardadleta.com/' %}
{% capture out %}<svg class="arrow" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 16 16 4M5 4h11v11"/></svg>{% endcapture %}
<main id="main" tabindex="-1">
  <section class="frontispiece" id="-welcome-im-richard-adleta" aria-labelledby="page-title">
    <div class="lead">
      <p class="author-name">{{ site.author.display_name | escape }}</p>
      <h1 id="page-title">My resume, <em>off the page.</em></h1>
      <p class="invitation">I built a viewer so you could follow a skill from one job to the next. That gave me <a href="{{ viewer }}#projects?detail=project-resume-viewer">one more project</a> to put on my resume.</p>
      <div class="actions">
        <a class="open-viewer" href="{{ viewer }}"><span><span class="verb">Open </span>interactive resume</span> {{ out }}</a>
        <a class="skip-files" href="#downloads">Downloads
          <svg class="arrow" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M9 2v13M4 10l5 5 5-5"/></svg>
        </a>
      </div>
    </div>
    <div class="book-scene" aria-hidden="true">
      {% include feature/pop.svg %}
      <canvas></canvas>
    </div>
  </section>

  <section class="screening" id="-what-sets-me-apart" aria-labelledby="timeline-heading">
    <span class="alias" id="core-strengths"></span>
    <a class="watch" href="{{ viewer }}#visualizer">
      <div class="trailer">
        <h2 id="timeline-heading">My career in <em>30 seconds.</em></h2>
        <span id="launch">
          <svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true"><circle cx="18" cy="18" r="16.8"/><path d="M14.5 10.5 25 18 14.5 25.5Z"/></svg>
          Open Visualizer {{ out }}
        </span>
      </div>
      <p id="timeline-legend">Follow my jobs above the line and my projects below it. Arrows show what’s still underway.</p>
      <div class="career-preview" aria-hidden="true" data-name="{{ site.data.resume.basics.name | escape }}">
        {% include feature/chart.html %}
      </div>
    </a>
  </section>

  <nav class="more-views" id="-technologies--expertise" aria-label="More ways to explore my resume">
    <span class="alias" id="&#xFE0F;-technologies--expertise"></span>
    <a href="{{ viewer }}#infographic">
      <svg class="spot" viewBox="0 0 72 60" width="72" height="60" aria-hidden="true">
        <circle cx="34" cy="30" r="18" stroke="#bfd3eb" stroke-width="7"/>
        <circle cx="34" cy="30" r="14" stroke="#254973" stroke-width="1.4"/>
        <path stroke="#2657a6" stroke-width="2.6" d="M34 12V3m4 9 2-9m2 10 2-5m2 8 5-6m-2 9 5-4m-3 8 8-3m-7 7 12-2m-12 6 15 1m-15 3 12 4m-14 0 6 3m-9 0 5 5m-8-2 5 7m-8-5 3 7m-7-6 1 5"/>
        <path stroke="#123255" stroke-width="1.75" d="M33 48v5m-4-6-2 7m-2-8-3 6m0-9-5 6m2-10-8 5m6-9-10 4m9-8-7 1m7-5-8-1m10-3-6-2m9-2-6-5m9 1-3-5m8 3-2-5"/>
        <path d="M32 5Q15 6 9 22m34 33q8-2 16-12" stroke="#6991c7"/>
      </svg>
      <span>See the infographic</span> {{ out }}
    </a>
    <a href="{{ viewer }}#skills">
      <svg class="spot" viewBox="0 0 72 60" width="72" height="60" aria-hidden="true">
        <path d="M12 30C30 30 32 8 58 8M12 30C36 30 40 49 59 49M12 30H61" stroke="#194977" stroke-width="2"/>
        <path d="M11 30C25 30 34 13 59 11M11 30C31 30 31 5 57 5M11 30C24 30 40 34 62 32M12 30C39 30 36 53 61 52" stroke="#6b9ad4"/>
        <g fill="#d8e9ff" stroke="#103963" stroke-width="1.5">
          <circle cx="12" cy="30" r="7"/><circle cx="58" cy="8" r="4"/><circle cx="61" cy="30" r="4"/><circle cx="58" cy="49" r="4"/>
        </g>
        <circle fill="#1857c8" cx="12" cy="30" r="4"/>
      </svg>
      <span>Explore my skills</span> {{ out }}
    </a>
    <a href="{{ viewer }}#projects">
      <svg class="spot" viewBox="0 0 72 60" width="72" height="60" aria-hidden="true">
        <g stroke="#183e6b" stroke-width="1.6">
          <path fill="#3264a2" d="M6 38 37 29 66 39 33 53Z"/>
          <path fill="#c2d8f3" d="M6 31 37 20 66 31 33 44Z"/>
          <path fill="#fdfefe" d="M6 22 37 8 66 22 33 35Z"/>
          <path d="M14 23 37 13 56 22 33 30ZM34 16l18 8M29 19l15 6m-22-4 16 7M13 28l18 9m9 2 15-6" stroke="#6694ce" stroke-width="1"/>
        </g>
        <path d="M6 19l12-6m-7 32 10 5m22-41 18 8m-14 36 16-8" stroke="#6c8fb9"/>
      </svg>
      <span>Browse my projects</span> {{ out }}
    </a>
  </nav>

  <section id="downloads" tabindex="-1" aria-labelledby="-explore-my-career">
    <div class="files-intro">
      <h2 id="-explore-my-career" tabindex="-1">Downloads</h2>
      {% include feature/folder.svg %}
    </div>
    <div class="editions">
      {% assign kinds = 'condensed full' | split: ' ' %}
      {% for kind in kinds %}
        <section class="edition" aria-labelledby="{{ kind }}-resume">
          <div class="edition-head">
            <h3 id="{{ kind }}-resume">{{ kind | capitalize }} resume</h3>
            <a href="{{ '/resume/' | append: kind | relative_url }}" aria-label="Read online, {{ kind }} resume">Read online
              <svg class="arrow" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 9h14m-5-5 5 5-5 5"/></svg>
            </a>
          </div>
          {% if kind == 'condensed' %}
            <p>Recent work and selected projects.</p>
          {% else %}
            <p>My work history, projects and skills in detail.</p>
          {% endif %}
          {% include formats-row.html edition=kind %}
        </section>
      {% endfor %}
      <p class="format-note">Both JSON files contain the complete resume.</p>
    </div>
  </section>
  <nav class="afterword" aria-label="Related pages" id="-lets-collaborate">
    <a href="{{ '/about' | relative_url }}#-my-approach">Why I built the viewer {{ out }}</a>
    <a href="{{ '/resume/timeline' | relative_url }}">Original timeline {{ out }}</a>
  </nav>
</main>
