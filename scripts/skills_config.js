/**
 * SkillBridge — Role-to-Skills Configuration
 * Single source of truth for Step 2 (Required Skills) and Step 3 (Self-Assessment).
 *
 * Software Developer and Data Analyst are fully populated.
 * Remaining roles contain placeholder data ready to be expanded later.
 */

window.ONBOARDING_ROLES = [
  'Software Developer',
  'Data Analyst',
  'Data Scientist',
  'ML/AI Engineer',
  'Full Stack Developer',
  'Backend Developer'
];

window.COMPANY_TYPES = [
  'Service-based',
  'Product-based',
  'Startup',
  'Not sure'
];

window.SKILL_LEVELS = [
  'Never heard of it',
  'Beginner',
  'Intermediate',
  'Advanced'
];

window.ROLE_SKILLS_CONFIG = {
  'Software Developer': {
    summary: 'Strong problem-solving, clean code, and CS fundamentals tested in campus OAs and technical interviews.',
    core: [
      {
        name: 'Data Structures & Algorithms',
        why: 'Forms 70%+ of coding rounds and online assessments at product and service companies.'
      },
      {
        name: 'Object-Oriented Programming (OOP)',
        why: 'Frequently tested in technical interviews and machine coding rounds for writing modular code.'
      },
      {
        name: 'SQL & Relational Databases',
        why: 'Every SDE role expects you to write joins, aggregations, and design normalized schemas.'
      },
      {
        name: 'Operating Systems & DBMS',
        why: 'Core CS subjects directly asked in campus technical interviews to test system fundamentals.'
      },
      {
        name: 'Git & Version Control',
        why: 'Essential for collaborating on team codebases and showcasing clean commit history in projects.'
      }
    ],
    goodToHave: [
      {
        name: 'System Design Basics',
        why: 'Helps you stand out in product-based and startup interviews when discussing scalability.'
      },
      {
        name: 'Computer Networks (HTTP/TCP)',
        why: 'Commonly asked in backend-leaning interviews to verify how web requests work end-to-end.'
      },
      {
        name: 'Unit Testing & Debugging',
        why: 'Shows interviewers you write reliable, production-ready code rather than just quick scripts.'
      },
      {
        name: 'REST APIs',
        why: 'Expected when explaining your resume projects and how client-server apps communicate.'
      }
    ]
  },

  'Data Analyst': {
    summary: 'Querying business data, cleaning messy datasets, and turning metrics into clear decisions.',
    core: [
      {
        name: 'SQL (Joins, CTEs, Window Functions)',
        why: 'The #1 filter in Data Analyst screening tests and live SQL case-study interviews.'
      },
      {
        name: 'Excel & Spreadsheets',
        why: 'Tested in almost every analyst assignment using pivot tables, XLOOKUP, and conditional logic.'
      },
      {
        name: 'Data Visualization (Power BI / Tableau)',
        why: 'Interviewers evaluate your ability to build executive dashboards that tell a clear story.'
      },
      {
        name: 'Python (Pandas & NumPy)',
        why: 'Needed for automating data cleaning and handling datasets too large for spreadsheets.'
      },
      {
        name: 'Statistics & A/B Testing Basics',
        why: 'Asked in product-sense rounds to validate whether metric changes are statistically meaningful.'
      }
    ],
    goodToHave: [
      {
        name: 'Business Metrics & KPIs',
        why: 'Helps you crack open-ended case studies around retention, churn, and conversion funnels.'
      },
      {
        name: 'Data Cleaning & ETL Concepts',
        why: 'Proves you can handle real-world missing values, duplicates, and inconsistent formats.'
      },
      {
        name: 'Storytelling & Presentation',
        why: 'Analysts are hired to communicate insights clearly to non-technical stakeholders.'
      }
    ]
  },

  'Data Scientist': {
    summary: 'Placeholder skills list for Data Scientist — ready to be expanded later.',
    core: [
      {
        name: 'Python for Data Science',
        why: 'Placeholder: Core language used for modeling, experimentation, and data pipelines.'
      },
      {
        name: 'Statistics & Probability',
        why: 'Placeholder: Foundation for hypothesis testing, distributions, and model evaluation.'
      },
      {
        name: 'Machine Learning Fundamentals',
        why: 'Placeholder: Tested in technical rounds on regression, classification, and validation.'
      },
      {
        name: 'SQL & Data Wrangling',
        why: 'Placeholder: Required for extracting and preparing training datasets from warehouses.'
      }
    ],
    goodToHave: [
      {
        name: 'Feature Engineering',
        why: 'Placeholder: Improves model accuracy on real-world tabular placement case studies.'
      },
      {
        name: 'Experiment Tracking',
        why: 'Placeholder: Demonstrates reproducible workflows in portfolio projects.'
      }
    ]
  },

  'ML/AI Engineer': {
    summary: 'Placeholder skills list for ML/AI Engineer — ready to be expanded later.',
    core: [
      {
        name: 'Python & Software Engineering',
        why: 'Placeholder: Needed to write clean, maintainable ML services and training scripts.'
      },
      {
        name: 'Machine Learning & Deep Learning',
        why: 'Placeholder: Core algorithms and neural network concepts asked in ML interviews.'
      },
      {
        name: 'PyTorch or TensorFlow',
        why: 'Placeholder: Primary frameworks expected when discussing model training in projects.'
      },
      {
        name: 'Model Evaluation & Tuning',
        why: 'Placeholder: Shows you know how to diagnose overfitting and select the right metrics.'
      }
    ],
    goodToHave: [
      {
        name: 'FastAPI & Model Serving',
        why: 'Placeholder: Helps you deploy trained models as live APIs for resume demos.'
      },
      {
        name: 'Docker & MLOps Basics',
        why: 'Placeholder: Valuable for startup and product roles focused on production AI.'
      }
    ]
  },

  'Full Stack Developer': {
    summary: 'Placeholder skills list for Full Stack Developer — ready to be expanded later.',
    core: [
      {
        name: 'HTML, CSS & Modern JavaScript',
        why: 'Placeholder: Fundamental building blocks tested in frontend machine coding rounds.'
      },
      {
        name: 'React / Frontend Framework',
        why: 'Placeholder: Most common stack expected for building interactive client applications.'
      },
      {
        name: 'Backend & REST APIs (Node.js / Python)',
        why: 'Placeholder: Required for handling business logic, routing, and server integrations.'
      },
      {
        name: 'Databases (SQL / NoSQL)',
        why: 'Placeholder: Essential for modeling and persisting application data reliably.'
      }
    ],
    goodToHave: [
      {
        name: 'Authentication & Web Security',
        why: 'Placeholder: Shows awareness of JWT, sessions, and protecting user routes.'
      },
      {
        name: 'Git & Cloud Deployment',
        why: 'Placeholder: Proves you can ship live, working full-stack projects.'
      }
    ]
  },

  'Backend Developer': {
    summary: 'Placeholder skills list for Backend Developer — ready to be expanded later.',
    core: [
      {
        name: 'Server-Side Language (Java / Python / Node / Go)',
        why: 'Placeholder: Primary language used in coding tests and API implementation rounds.'
      },
      {
        name: 'REST API Design',
        why: 'Placeholder: Tested via CRUD design, status codes, validation, and error handling.'
      },
      {
        name: 'Relational Databases & SQL',
        why: 'Placeholder: Crucial for indexing, transactions, and query optimization questions.'
      },
      {
        name: 'Data Structures & Algorithms',
        why: 'Placeholder: Standard filter for backend engineering online assessments.'
      }
    ],
    goodToHave: [
      {
        name: 'Caching (Redis) & Queues',
        why: 'Placeholder: Great talking point when explaining how you scale slow endpoints.'
      },
      {
        name: 'Docker & Testing',
        why: 'Placeholder: Demonstrates production readiness in backend portfolio projects.'
      }
    ]
  }
};
