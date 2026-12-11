//! The servers validator: it reads its arguments, makes the components and the glue, and checks the servers
//! once, as its schedule runs it. The Dockerfile and the end-to-end harness run it with these arguments.

mod glue;

use std::io::Write;
use std::sync::Arc;

use chrono::Local;
use clap::{Arg, ArgAction, Command, parser::ValueSource, value_parser};
use env_logger::Builder;
use log::{LevelFilter, error, info};
use servers_check::ports::Inbound;

use glue::database::Database;
use glue::servers_check::ServersCheckGlue;

fn init_logger() {
    Builder::new()
        .format(|buf, record| {
            writeln!(
                buf,
                "{} [{}] - {}",
                Local::now().format("%Y-%m-%dT%H:%M:%S"),
                record.level(),
                record.args()
            )
        })
        .filter(None, LevelFilter::Info)
        .init();
}

fn command() -> Command {
    Command::new("simplex-catalog-servers-validator")
        .author("Ed Asriyan")
        .arg(
            Arg::new("maxmind-db-path")
                .long("maxmind-db-path")
                .value_name("PATH")
                .help("Sets the path to the MaxMind GeoIP database")
                .num_args(1)
                .required(true),
        )
        .arg(
            Arg::new("smp-client-ws-url")
                .long("smp-client-ws-url")
                .value_name("URL")
                .help("Sets the SMP client WebSocket URL")
                .num_args(1)
                .required(true),
        )
        .arg(
            Arg::new("dry")
                .long("dry")
                .required(false)
                .action(ArgAction::SetTrue)
                .help("Dry run mode. No changes will be made to the database."),
        )
        .arg(
            Arg::new("retry-count")
                .long("retry-count")
                .value_name("COUNT")
                .help("Sets the number of retry attempts")
                .num_args(1)
                .value_parser(value_parser!(u32))
                .required(true),
        )
        .arg(
            Arg::new("socks5-proxy")
                .long("socks5-proxy")
                .value_name("URL")
                .help("Sets the SOCKS5 proxy to gateway. Example: socks5h://localhost:1080")
                .num_args(1)
                .required(true),
        )
        .arg(
            Arg::new("supabase-url")
                .long("supabase-url")
                .value_name("URL")
                .help("Sets the Supabase URL for the database")
                .num_args(1)
                .required(true),
        )
        .arg(
            Arg::new("supabase-key")
                .long("supabase-key")
                .value_name("KEY")
                .help("Sets the Supabase API key for the database")
                .num_args(1)
                .required(true),
        )
}

#[tokio::main]
async fn main() {
    init_logger();
    let args = command().get_matches();
    let arg = |name: &str| args.get_one::<String>(name).expect("required argument");
    let dry = args.value_source("dry") == Some(ValueSource::CommandLine);
    let retry_count = *args.get_one::<u32>("retry-count").expect("required argument");
    if dry {
        info!("Running in dry mode. No changes will be made to the database.");
    }

    let Some(simplex) = simplex::new(arg("smp-client-ws-url")).await else {
        error!("No server can be checked without the SimpleX CLI");
        std::process::exit(1);
    };
    let geoip = geoip::new(arg("maxmind-db-path")).expect("Cannot initialize GeoIP");
    let info_page = info_page::new(arg("socks5-proxy")).expect("Cannot reach the SOCKS5 proxy");
    let database = Database::new(arg("supabase-url"), arg("supabase-key"), dry);
    let check = servers_check::new(ServersCheckGlue {
        simplex: Arc::new(simplex),
        geoip: Arc::new(geoip),
        info_page: Arc::new(info_page),
        database: Arc::new(database),
    });

    if check.check_servers(retry_count).await.is_err() {
        std::process::exit(1);
    }
}
