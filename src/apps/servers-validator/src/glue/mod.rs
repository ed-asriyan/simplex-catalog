//! What joins the servers check to what it needs: the SimpleX CLI, the GeoIP database and the web in this
//! app, and the database across the network, whose half here is `database`.

pub mod database;
pub mod servers_check;
