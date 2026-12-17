-- Initial editorial content for the published portfolio case studies.
-- These descriptions are intentionally factual and do not claim unverified metrics.

update public.cv_projects set
case_study_problem = 'Pub teams often manage stock, ordering, shift tasks, handovers and maintenance across separate tools or informal processes. That makes it harder to keep the day-to-day operation visible and consistent.',
case_study_approach = 'Shape the product around real hospitality workflows rather than starting with a generic dashboard. Organise the experience into clear operational areas, keep the interface focused on the task at hand, and build the system in small testable increments.',
case_study_architecture = 'A modular browser application using HTML, CSS and JavaScript, Bootstrap for the interface and Supabase for authentication and PostgreSQL data. Access is controlled through database policies and workspace membership. The public portfolio links to the prototype; this case study does not imply that every planned module is production-ready.',
case_study_contribution = 'I defined the product direction from first-hand pub experience, mapped operational requirements, developed the interface and application modules, connected the database and authentication, and iterated on permissions and workflows.',
case_study_outcomes = 'A working prototype with a connected database, authentication and access approvals, plus operational areas for inventory, stocktakes, ordering, shift checklists, handovers, maintenance and staff administration. It remains under active development.',
case_study_learnings = 'Operational software needs clear permissions, reliable data and a workflow that makes sense to staff under time pressure. The next priorities are deeper testing, stronger reporting, mobile usability and completing the remaining operational workflows.',
technologies = 'HTML, CSS, JavaScript, Bootstrap 5, Supabase, PostgreSQL, GitHub Pages'
where slug = 'tavernstack-pub-management-system';

update public.cv_projects set
case_study_problem = 'Managing a PlayStation Network friends list can become repetitive, especially when reviewing a large list and wanting to avoid removing the wrong people.',
case_study_approach = 'Build a focused utility that makes review deliberate: provide preview and whitelist controls, keep notes and logs, and support importing and exporting information so users can manage their own workflow.',
case_study_architecture = 'An independent Python application with both graphical and command-line workflows. The project includes user-facing controls for reviewing actions and keeping supporting records.',
case_study_contribution = 'I developed the tool and its user workflows, including the preview and whitelist approach, import/export support, notes, backups, logging and theme options.',
case_study_outcomes = 'The project brings the main management workflow into one utility and includes safeguards intended to make review more controlled. It is an independent software project rather than an official PlayStation product.',
case_study_learnings = 'Tools that perform bulk or consequential actions should make the intended changes visible before execution. Clear logs, reversible preparation and user-controlled safeguards are important parts of the experience.',
technologies = 'Python'
where slug = 'psn-unfriender-tool';

update public.cv_projects set
case_study_problem = 'Digital inclusion projects need practical support that helps participants access resources, use online tools and take part in learning activities.',
case_study_approach = 'Contribute to the wider collaborative programme through practical digital assistance, accessible resources, IT support and engagement with online activities.',
case_study_architecture = 'This was a collaborative programme rather than a standalone software product. The work involved supporting digital resources and online participation within a wider creative learning environment.',
case_study_contribution = 'My contribution included digital assistant work, supporting learning resources, helping with IT and platform use, and assisting with online workshops and engagement.',
case_study_outcomes = 'Contributed to a wider initiative supporting digital inclusion and creative learning for care-experienced learners. The work was collaborative, so outcomes belong to the wider team and programme.',
case_study_learnings = 'Good digital support is not only about the tools. It also depends on clear communication, patience, accessible resources and understanding the needs of the people using them.',
technologies = 'Digital learning resources, IT support, online collaboration'
where slug = 'the-articulate-hub';

update public.cv_projects set
case_study_problem = 'A personal portfolio needs to do more than list experience. It should make work easy to explore, explain what was built and give employers a clear way to make contact.',
case_study_approach = 'Develop the site as a multi-page portfolio with a consistent visual system, live content management, a project showcase and direct employer contact. Keep public content separate from private administration.',
case_study_architecture = 'A static front end hosted on GitHub Pages, with HTML, CSS and JavaScript. Supabase provides PostgreSQL-backed CV content, project publishing, enquiries and privacy-conscious analytics. A private admin page uses email OTP authentication and database row-level security.',
case_study_contribution = 'I shaped the design and content, built the front-end pages and interactive components, connected the custom domain, configured the database-backed content workflow and maintain the site through GitHub.',
case_study_outcomes = 'A live custom-domain portfolio with a database-managed CV, project publishing, private administration, employer enquiries and an expanding technical case-study section.',
case_study_learnings = 'A portfolio can itself demonstrate product thinking when it is maintained like a real application: content needs ownership, data needs access controls, and the visitor journey should make the next step obvious.',
technologies = 'HTML, CSS, JavaScript, Supabase, PostgreSQL, GitHub Pages, GitHub Actions'
where slug = 'building-my-own-digital-space';

update public.cv_projects set
case_study_problem = 'Home technology often becomes less useful when devices are locked into default interfaces or privacy settings that do not suit the way someone wants to use them.',
case_study_approach = 'Explore practical ways to customise devices, automate repeatable tasks and understand network privacy, while testing changes carefully and documenting what works.',
case_study_architecture = 'A collection of hands-on experiments across Android, Fire TV and local command-line tooling rather than one packaged product. Work includes device configuration, ADB workflows, Termux and DNS filtering.',
case_study_contribution = 'I carry out the experiments, research the available tools, build repeatable command-line workflows and troubleshoot device behaviour.',
case_study_outcomes = 'A practical learning area covering device customisation, Android debugging, launcher configuration and privacy-focused network tooling.',
case_study_learnings = 'Device customisation is a balance between flexibility and reliability. Changes should be reversible, tested against the actual device and documented so they can be repeated.',
technologies = 'Android, ADB, Termux, Fire TV, DNS filtering'
where slug = 'home-technology-lab';
