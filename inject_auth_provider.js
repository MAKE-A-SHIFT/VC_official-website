const fs = require('fs');

let layout = fs.readFileSync('src/app/layout.tsx', 'utf8');

if (!layout.includes('AuthProvider')) {
  layout = layout.replace(
    'import { Navbar } from "@/components/layout/Navbar";',
    'import { Navbar } from "@/components/layout/Navbar";\nimport { AuthProvider } from "@/components/auth/AuthProvider";'
  );

  layout = layout.replace(
    '<Navbar />',
    '<AuthProvider>\n          <Navbar />'
  );

  layout = layout.replace(
    '</main>\n      </body>',
    '</main>\n        </AuthProvider>\n      </body>'
  );

  fs.writeFileSync('src/app/layout.tsx', layout);
  console.log('Injected AuthProvider into layout.tsx');
} else {
  console.log('AuthProvider already exists in layout.tsx');
}
