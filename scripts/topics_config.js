/**
 * SkillBridge — Placement-Focused Topics Configuration
 * Maps each skill name (matching scripts/skills_config.js exactly) to its topics.
 *
 * IMPORTANT: Never change a topic's `id` slug once created;
 * Notes, Tests, and user_topic_progress reference these stable IDs.
 */

(function () {
  function buildSqlTopics(skillName) {
    return [
      {
        id: 'sql-select-filtering',
        skillName,
        title: 'SELECT, WHERE & Filtering',
        description: 'Filter rows accurately with WHERE, IN, BETWEEN, LIKE, and NULL handling.',
        importance: 'must know'
      },
      {
        id: 'sql-sorting-pagination',
        skillName,
        title: 'ORDER BY, DISTINCT & LIMIT',
        description: 'Deduplicate results and fetch top-N records cleanly in query outputs.',
        importance: 'must know'
      },
      {
        id: 'sql-aggregations-group-by',
        skillName,
        title: 'Aggregations, GROUP BY & HAVING',
        description: 'Summarize data with COUNT, SUM, AVG and filter grouped results using HAVING.',
        importance: 'must know'
      },
      {
        id: 'sql-joins',
        skillName,
        title: 'INNER, LEFT, RIGHT & SELF Joins',
        description: 'Combine relational tables accurately without dropping unmatched rows.',
        importance: 'must know'
      },
      {
        id: 'sql-subqueries',
        skillName,
        title: 'Subqueries & Correlated Subqueries',
        description: 'Write nested queries with IN, EXISTS, and scalar subqueries for multi-step logic.',
        importance: 'must know'
      },
      {
        id: 'sql-window-functions',
        skillName,
        title: 'Window Functions (ROW_NUMBER, RANK, LAG)',
        description: 'Compute rankings, running totals, and row-to-row comparisons without collapsing rows.',
        importance: 'must know'
      },
      {
        id: 'sql-ctes',
        skillName,
        title: 'Common Table Expressions (CTEs)',
        description: 'Break complex multi-join queries into readable, modular WITH blocks.',
        importance: 'must know'
      },
      {
        id: 'sql-constraints-keys',
        skillName,
        title: 'Primary Keys, Foreign Keys & Constraints',
        description: 'Enforce referential integrity with NOT NULL, UNIQUE, CHECK, and cascading deletes.',
        importance: 'must know'
      },
      {
        id: 'sql-normalization',
        skillName,
        title: 'Normalization (1NF, 2NF, 3NF)',
        description: 'Design clean tables that eliminate update anomalies and redundant data.',
        importance: 'must know'
      },
      {
        id: 'sql-indexes',
        skillName,
        title: 'Indexes & B-Tree Tradeoffs',
        description: 'Speed up read lookups with single/composite indexes while understanding write overhead.',
        importance: 'good to know'
      },
      {
        id: 'sql-transactions',
        skillName,
        title: 'Transactions & ACID Properties',
        description: 'Keep multi-step writes safe using COMMIT, ROLLBACK, and isolation levels.',
        importance: 'good to know'
      },
      {
        id: 'sql-query-optimization',
        skillName,
        title: 'Query Optimization Basics (EXPLAIN)',
        description: 'Read query plans, avoid full table scans, and write index-friendly predicates.',
        importance: 'good to know'
      }
    ];
  }

  window.SKILL_TOPICS_CONFIG = {
    // ── Software Developer Skills ──────────────────────────────
    'Data Structures & Algorithms': [
      {
        id: 'dsa-complexity-big-o',
        skillName: 'Data Structures & Algorithms',
        title: 'Time & Space Complexity (Big-O)',
        description: 'Analyze loop bounds and recursion depth to pass strict online assessment limits.',
        importance: 'must know'
      },
      {
        id: 'dsa-arrays-two-pointers',
        skillName: 'Data Structures & Algorithms',
        title: 'Arrays, Two Pointers & Sliding Window',
        description: 'Solve subarray and pair-sum problems in O(N) without nested loops.',
        importance: 'must know'
      },
      {
        id: 'dsa-hashing-maps',
        skillName: 'Data Structures & Algorithms',
        title: 'HashMaps & HashSets',
        description: 'Use frequency counting and O(1) lookups to optimize brute-force solutions.',
        importance: 'must know'
      },
      {
        id: 'dsa-stacks-queues',
        skillName: 'Data Structures & Algorithms',
        title: 'Stacks, Queues & Monotonic Stack',
        description: 'Handle balanced parentheses, next-greater element, and BFS queue problems.',
        importance: 'must know'
      },
      {
        id: 'dsa-linked-lists',
        skillName: 'Data Structures & Algorithms',
        title: 'Linked Lists & Fast/Slow Pointers',
        description: 'Reverse lists, detect cycles, and merge sorted lists in-place.',
        importance: 'must know'
      },
      {
        id: 'dsa-binary-search',
        skillName: 'Data Structures & Algorithms',
        title: 'Binary Search & Search on Answer',
        description: 'Apply logarithmic search on sorted arrays and monotonic answer ranges.',
        importance: 'must know'
      },
      {
        id: 'dsa-trees-graphs',
        skillName: 'Data Structures & Algorithms',
        title: 'Trees, BSTs & Graph Traversals (BFS/DFS)',
        description: 'Traverse hierarchies, check BST properties, and find connected components.',
        importance: 'must know'
      },
      {
        id: 'dsa-dp-basics',
        skillName: 'Data Structures & Algorithms',
        title: 'Recursion, Memoization & 1D/2D DP',
        description: 'Break overlapping subproblems into state transitions for product-company rounds.',
        importance: 'good to know'
      }
    ],

    'Object-Oriented Programming (OOP)': [
      {
        id: 'oop-classes-encapsulation',
        skillName: 'Object-Oriented Programming (OOP)',
        title: 'Classes, Objects & Encapsulation',
        description: 'Protect internal state with access modifiers, constructors, and getters/setters.',
        importance: 'must know'
      },
      {
        id: 'oop-inheritance-polymorphism',
        skillName: 'Object-Oriented Programming (OOP)',
        title: 'Inheritance & Polymorphism',
        description: 'Explain compile-time overloading vs runtime method overriding with examples.',
        importance: 'must know'
      },
      {
        id: 'oop-abstraction-interfaces',
        skillName: 'Object-Oriented Programming (OOP)',
        title: 'Abstract Classes vs Interfaces',
        description: 'Know when to use contracts vs shared base behavior in Java/C++/Python.',
        importance: 'must know'
      },
      {
        id: 'oop-solid-principles',
        skillName: 'Object-Oriented Programming (OOP)',
        title: 'SOLID Design Principles',
        description: 'Structure clean, extensible classes for machine coding and LLD rounds.',
        importance: 'good to know'
      },
      {
        id: 'oop-common-patterns',
        skillName: 'Object-Oriented Programming (OOP)',
        title: 'Singleton, Factory & Strategy Patterns',
        description: 'Apply foundational design patterns to common placement LLD prompts.',
        importance: 'good to know'
      }
    ],

    'SQL & Relational Databases': buildSqlTopics('SQL & Relational Databases'),

    'Operating Systems & DBMS': [
      {
        id: 'os-processes-threads',
        skillName: 'Operating Systems & DBMS',
        title: 'Processes, Threads & Context Switching',
        description: 'Explain shared memory, thread safety, and why threads are lighter than processes.',
        importance: 'must know'
      },
      {
        id: 'os-cpu-scheduling',
        skillName: 'Operating Systems & DBMS',
        title: 'CPU Scheduling Algorithms',
        description: 'Compare FCFS, SJF, and Round Robin on turnaround time and starvation.',
        importance: 'must know'
      },
      {
        id: 'os-deadlocks-synchronization',
        skillName: 'Operating Systems & DBMS',
        title: 'Deadlocks, Mutexes & Semaphores',
        description: 'State the 4 Coffman conditions and how locks prevent race conditions.',
        importance: 'must know'
      },
      {
        id: 'os-virtual-memory-paging',
        skillName: 'Operating Systems & DBMS',
        title: 'Virtual Memory, Paging & Thrashing',
        description: 'Understand page tables, TLB hits, and page replacement basics.',
        importance: 'good to know'
      },
      {
        id: 'dbms-concurrency-locking',
        skillName: 'Operating Systems & DBMS',
        title: 'DBMS Concurrency Control & Locks',
        description: 'Explain shared vs exclusive locks, dirty reads, and two-phase locking.',
        importance: 'good to know'
      }
    ],

    'Git & Version Control': [
      {
        id: 'git-basics-workflow',
        skillName: 'Git & Version Control',
        title: 'Init, Stage, Commit & Status',
        description: 'Track changes cleanly with atomic commits and meaningful messages.',
        importance: 'must know'
      },
      {
        id: 'git-branching-merging',
        skillName: 'Git & Version Control',
        title: 'Branching, Merging & Merge Conflicts',
        description: 'Work on feature branches and resolve conflicting edits safely.',
        importance: 'must know'
      },
      {
        id: 'git-remotes-prs',
        skillName: 'Git & Version Control',
        title: 'Push, Pull, Fetch & Pull Requests',
        description: 'Collaborate on GitHub using forks, upstream sync, and code reviews.',
        importance: 'must know'
      },
      {
        id: 'git-undo-rebase',
        skillName: 'Git & Version Control',
        title: 'Reset, Revert, Stash & Rebase Basics',
        description: 'Safely undo mistakes and keep branch history clean.',
        importance: 'good to know'
      }
    ],

    'System Design Basics': [
      {
        id: 'sd-client-server-scaling',
        skillName: 'System Design Basics',
        title: 'Vertical vs Horizontal Scaling & Load Balancers',
        description: 'Distribute traffic across multiple servers without single points of failure.',
        importance: 'must know'
      },
      {
        id: 'sd-caching-cdn',
        skillName: 'System Design Basics',
        title: 'Caching (Redis) & CDNs',
        description: 'Cut database load and latency using cache-aside and edge caching.',
        importance: 'must know'
      },
      {
        id: 'sd-sql-vs-nosql',
        skillName: 'System Design Basics',
        title: 'SQL vs NoSQL Tradeoffs',
        description: 'Choose relational vs document/key-value stores based on access patterns.',
        importance: 'must know'
      },
      {
        id: 'sd-rate-limiting-queues',
        skillName: 'System Design Basics',
        title: 'Rate Limiting & Message Queues',
        description: 'Protect APIs from spikes and offload slow work to background workers.',
        importance: 'good to know'
      }
    ],

    'Computer Networks (HTTP/TCP)': [
      {
        id: 'net-osi-tcp-ip',
        skillName: 'Computer Networks (HTTP/TCP)',
        title: 'OSI Model & TCP/IP Layers',
        description: 'Map protocols like HTTP, TCP, IP, and DNS to their network layers.',
        importance: 'must know'
      },
      {
        id: 'net-tcp-vs-udp',
        skillName: 'Computer Networks (HTTP/TCP)',
        title: 'TCP 3-Way Handshake vs UDP',
        description: 'Explain reliability, ordering, and why streaming apps prefer UDP.',
        importance: 'must know'
      },
      {
        id: 'net-dns-http-https',
        skillName: 'Computer Networks (HTTP/TCP)',
        title: 'DNS Lookup & HTTP vs HTTPS (TLS)',
        description: 'Walk through what happens in the browser when you open a URL.',
        importance: 'must know'
      },
      {
        id: 'net-http-status-methods',
        skillName: 'Computer Networks (HTTP/TCP)',
        title: 'HTTP Methods, Headers & Status Codes',
        description: 'Use GET/POST/PUT/DELETE and 2xx/4xx/5xx codes accurately.',
        importance: 'good to know'
      }
    ],

    'Unit Testing & Debugging': [
      {
        id: 'test-unit-assertions',
        skillName: 'Unit Testing & Debugging',
        title: 'Writing Unit Tests & Edge Cases',
        description: 'Test boundary inputs, empty states, and error paths systematically.',
        importance: 'must know'
      },
      {
        id: 'test-mocking-isolation',
        skillName: 'Unit Testing & Debugging',
        title: 'Mocking External Dependencies',
        description: 'Isolate business logic from databases and third-party APIs during tests.',
        importance: 'good to know'
      },
      {
        id: 'test-debugging-breakpoints',
        skillName: 'Unit Testing & Debugging',
        title: 'Breakpoints, Stack Traces & Logs',
        description: 'Pinpoint root causes quickly using IDE debuggers and structured logs.',
        importance: 'must know'
      },
      {
        id: 'test-integration-basics',
        skillName: 'Unit Testing & Debugging',
        title: 'Unit vs Integration Testing',
        description: 'Understand what each test layer catches before shipping code.',
        importance: 'good to know'
      }
    ],

    'REST APIs': [
      {
        id: 'api-rest-resources',
        skillName: 'REST APIs',
        title: 'Resource Naming & CRUD Endpoints',
        description: 'Design predictable, noun-based endpoints with proper HTTP verbs.',
        importance: 'must know'
      },
      {
        id: 'api-validation-errors',
        skillName: 'REST APIs',
        title: 'Request Validation & Error Responses',
        description: 'Return clear 400/401/404/500 JSON payloads instead of crashing.',
        importance: 'must know'
      },
      {
        id: 'api-auth-jwt-sessions',
        skillName: 'REST APIs',
        title: 'API Authentication (JWT & Sessions)',
        description: 'Protect private endpoints and verify user identity on every request.',
        importance: 'must know'
      },
      {
        id: 'api-pagination-filtering',
        skillName: 'REST APIs',
        title: 'Pagination, Filtering & CORS',
        description: 'Handle large lists efficiently and configure cross-origin browser access.',
        importance: 'good to know'
      }
    ],

    // ── Data Analyst Skills ────────────────────────────────────
    'SQL (Joins, CTEs, Window Functions)': buildSqlTopics('SQL (Joins, CTEs, Window Functions)'),

    'Excel & Spreadsheets': [
      {
        id: 'excel-lookups',
        skillName: 'Excel & Spreadsheets',
        title: 'XLOOKUP, VLOOKUP & INDEX-MATCH',
        description: 'Merge data across sheets reliably without breaking column references.',
        importance: 'must know'
      },
      {
        id: 'excel-pivot-tables',
        skillName: 'Excel & Spreadsheets',
        title: 'Pivot Tables & Slicers',
        description: 'Slice multi-thousand-row datasets into summary reports in seconds.',
        importance: 'must know'
      },
      {
        id: 'excel-conditional-formulas',
        skillName: 'Excel & Spreadsheets',
        title: 'SUMIFS, COUNTIFS & Logical Formulas',
        description: 'Compute multi-condition KPIs using IF, AND, OR, and *IFS functions.',
        importance: 'must know'
      },
      {
        id: 'excel-cleaning-shortcuts',
        skillName: 'Excel & Spreadsheets',
        title: 'Data Cleaning & Text Functions',
        description: 'Fix messy strings and duplicates with TRIM, SPLIT, and Remove Duplicates.',
        importance: 'good to know'
      },
      {
        id: 'excel-charts-formatting',
        skillName: 'Excel & Spreadsheets',
        title: 'Conditional Formatting & Quick Charts',
        description: 'Highlight anomalies and trends directly inside spreadsheet deliverables.',
        importance: 'good to know'
      }
    ],

    'Data Visualization (Power BI / Tableau)': [
      {
        id: 'viz-chart-selection',
        skillName: 'Data Visualization (Power BI / Tableau)',
        title: 'Choosing the Right Chart Type',
        description: 'Match trends, comparisons, and distributions to line, bar, or scatter plots.',
        importance: 'must know'
      },
      {
        id: 'viz-star-schema-modeling',
        skillName: 'Data Visualization (Power BI / Tableau)',
        title: 'Data Modeling (Fact & Dimension Tables)',
        description: 'Connect tables cleanly in a star schema to avoid broken dashboard filters.',
        importance: 'must know'
      },
      {
        id: 'viz-calculated-fields-dax',
        skillName: 'Data Visualization (Power BI / Tableau)',
        title: 'Calculated Fields & Basic DAX Measures',
        description: 'Build dynamic YoY growth, conversion rate, and running total metrics.',
        importance: 'must know'
      },
      {
        id: 'viz-interactive-dashboards',
        skillName: 'Data Visualization (Power BI / Tableau)',
        title: 'Filters, Drill-Downs & Dashboard Layout',
        description: 'Design executive views with clear visual hierarchy and fast cross-filtering.',
        importance: 'good to know'
      }
    ],

    'Python (Pandas & NumPy)': [
      {
        id: 'py-pandas-dataframes',
        skillName: 'Python (Pandas & NumPy)',
        title: 'DataFrames, Indexing & Filtering (.loc/.iloc)',
        description: 'Load CSV/Excel files and slice rows or columns cleanly in Pandas.',
        importance: 'must know'
      },
      {
        id: 'py-pandas-cleaning',
        skillName: 'Python (Pandas & NumPy)',
        title: 'Handling Missing Values & Duplicates',
        description: 'Detect nulls, impute values sensibly, and fix column data types.',
        importance: 'must know'
      },
      {
        id: 'py-pandas-groupby-merge',
        skillName: 'Python (Pandas & NumPy)',
        title: 'GroupBy Aggregations & Merging Tables',
        description: 'Perform SQL-style joins and multi-metric summaries directly in Python.',
        importance: 'must know'
      },
      {
        id: 'py-numpy-vectorization',
        skillName: 'Python (Pandas & NumPy)',
        title: 'NumPy Arrays & Vectorized Math',
        description: 'Run fast array calculations without slow Python row-by-row loops.',
        importance: 'good to know'
      },
      {
        id: 'py-eda-plotting',
        skillName: 'Python (Pandas & NumPy)',
        title: 'Exploratory Plots with Matplotlib / Seaborn',
        description: 'Spot outliers, skewness, and correlations during initial data exploration.',
        importance: 'good to know'
      }
    ],

    'Statistics & A/B Testing Basics': [
      {
        id: 'stats-descriptive',
        skillName: 'Statistics & A/B Testing Basics',
        title: 'Mean, Median, Variance & Percentiles',
        description: 'Choose median over mean for skewed salary or order-value distributions.',
        importance: 'must know'
      },
      {
        id: 'stats-distributions-clt',
        skillName: 'Statistics & A/B Testing Basics',
        title: 'Probability, Normal Distribution & CLT',
        description: 'Understand sampling variability and why confidence intervals work.',
        importance: 'must know'
      },
      {
        id: 'stats-hypothesis-testing',
        skillName: 'Statistics & A/B Testing Basics',
        title: 'Hypothesis Testing & p-Values',
        description: 'Interpret null hypotheses, p-values, and Type I vs Type II errors.',
        importance: 'must know'
      },
      {
        id: 'stats-ab-testing-design',
        skillName: 'Statistics & A/B Testing Basics',
        title: 'A/B Test Setup & Pitfalls',
        description: 'Define success metrics, sample sizes, and avoid peeking early in experiments.',
        importance: 'good to know'
      }
    ],

    'Business Metrics & KPIs': [
      {
        id: 'kpi-funnel-conversion',
        skillName: 'Business Metrics & KPIs',
        title: 'Funnel & Conversion Metrics',
        description: 'Break down user drop-offs from signup to purchase in product case rounds.',
        importance: 'must know'
      },
      {
        id: 'kpi-retention-churn',
        skillName: 'Business Metrics & KPIs',
        title: 'Retention, Cohorts & Churn Rate',
        description: 'Measure D1/D7/D30 retention and explain why cohort tracking matters.',
        importance: 'must know'
      },
      {
        id: 'kpi-revenue-cac-ltv',
        skillName: 'Business Metrics & KPIs',
        title: 'ARPU, CAC & Customer Lifetime Value',
        description: 'Connect product usage numbers to revenue health in analyst interviews.',
        importance: 'good to know'
      },
      {
        id: 'kpi-root-cause-analysis',
        skillName: 'Business Metrics & KPIs',
        title: 'Root Cause Analysis (Metric Drops)',
        description: 'Structure an answer when an interviewer asks why daily orders dropped 15%.',
        importance: 'must know'
      }
    ],

    'Data Cleaning & ETL Concepts': [
      {
        id: 'etl-dirty-data-patterns',
        skillName: 'Data Cleaning & ETL Concepts',
        title: 'Standardizing Formats, Dates & Strings',
        description: 'Normalize inconsistent timezones, casing, and currency columns.',
        importance: 'must know'
      },
      {
        id: 'etl-outliers-missing',
        skillName: 'Data Cleaning & ETL Concepts',
        title: 'Outlier Detection & Missing Data Rules',
        description: 'Decide when to drop, cap, or flag anomalous records without biasing results.',
        importance: 'must know'
      },
      {
        id: 'etl-pipeline-basics',
        skillName: 'Data Cleaning & ETL Concepts',
        title: 'Extract, Transform, Load (ETL vs ELT)',
        description: 'Understand how raw operational logs become clean analytical tables.',
        importance: 'good to know'
      },
      {
        id: 'etl-data-quality-checks',
        skillName: 'Data Cleaning & ETL Concepts',
        title: 'Automated Data Quality Checks',
        description: 'Validate row counts, uniqueness, and non-null keys before reporting.',
        importance: 'good to know'
      }
    ],

    'Storytelling & Presentation': [
      {
        id: 'story-so-what-insights',
        skillName: 'Storytelling & Presentation',
        title: 'Turning Charts into Actionable Insights',
        description: 'Lead with the business recommendation instead of only reading numbers.',
        importance: 'must know'
      },
      {
        id: 'story-executive-summary',
        skillName: 'Storytelling & Presentation',
        title: 'Structuring an Executive Summary',
        description: 'Present context, finding, and next step cleanly in 3 slides or 2 minutes.',
        importance: 'must know'
      },
      {
        id: 'story-avoiding-clutter',
        skillName: 'Storytelling & Presentation',
        title: 'Decluttering Visuals & Titles',
        description: 'Write takeaway headlines on charts so stakeholders grasp the point immediately.',
        importance: 'good to know'
      },
      {
        id: 'story-case-walkthrough',
        skillName: 'Storytelling & Presentation',
        title: 'Walking Through Portfolio Case Studies',
        description: 'Explain your SQL/dashboard project clearly in HR and hiring-manager rounds.',
        importance: 'must know'
      }
    ]
  };
})();
