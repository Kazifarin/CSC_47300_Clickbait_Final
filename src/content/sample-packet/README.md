# Sample course packet

Invented materials for the demo. Do not use real student work, or an
instructor's slides without permission.

- `calc2-syllabus.pdf`: unit order, exam dates, exam coverage, weights
- `calc2-notes-ibp.pdf`: two pages of notes on integration by parts (LIATE, one worked example)
- `calc2-problem-set-3.pdf`: indefinite, definite and "choose a method" questions
- Links: OpenStax Calculus Volume 2, section 3.1 (openly licensed), plus one paywalled textbook link the app should honestly fail to read
- `dsa-syllabus.pdf`: sorting, data structures, graphs; heapsort as the built topic

The PDFs are rendered from `source/*.txt` (`=== PAGE ===` starts a page):
`python scripts/build-sample-packet.py`. Links are in `links.json`.
