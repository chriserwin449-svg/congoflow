// CongoFlow Waitlist — point d'entrée Vercel unique.
// Tout /api/* arrive ICI (route attrape-tout) : inscription et administration
// partagent le même serveur → les données envoyées par les visiteurs sont
// directement visibles dans la page d'administration.
module.exports = require('../lib/router');
