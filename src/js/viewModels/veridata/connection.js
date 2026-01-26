define(['ojs/ojcore', 'knockout', 'jquery','appController','ojs/ojarraydataprovider', 'ojs/ojknockout',    
    "ojs/ojbutton", "ojs/ojmenu", "ojs/ojoption", "ojs/ojpopup", "ojs/ojformlayout",
    "ojs/ojselectsingle", "ojs/ojinputtext",  "ojs/ojinputnumber", 'ojs/ojvalidationgroup', "ojs/ojprogress-circle",
    "ojs/ojtable"
    ],
    function (oj, ko, $,app, ArrayDataProvider) {
        class AgentConnectionModel {
            constructor(args) {
                var self = this;
                self.DepName = args.DepName;

                self.connection_name = ko.observable();
                self.connection_description = ko.observable();
                self.dbname = ko.observable();
                self.connection_agent = ko.observable();
                self.port = ko.observable();
                self.connection_host = ko.observable();
                self.agentValid = ko.observable();
                self.logs = ko.observable("");

                self.eatNonNumbers = (event) => {
                    let charCode = event.which ? event.which : event.keyCode;
                    let char = String.fromCharCode(charCode);
                    let replacedValue = char.replace(/[^0-9]/g, '');
                    if (char !== replacedValue) {
                        event.preventDefault();
                    }
                };

                self.dbnamesArray =  ko.observableArray([
                    { id: 1, label: 'ORACLE', value: 'ORACLE'},
                ]);

                self.dbTypesDp = new ArrayDataProvider(self.dbnamesArray, {
                    keyAttributes: 'value'
                });

                self.openAddConnectionListener = ()=> {
                    let popup = document.getElementById('popup1');
                    popup.open('#btnGo');
                }

                self.cancelAddConnectionListener = () => {
                    let popup = document.getElementById('popup1');
                    popup.close();
                }
                
                self.cancelLogListener = () => {
                    let log_popup = document.getElementById('log-popup');
                    log_popup.close(); 
                }

                self.getVeridataToken = ()=>{
                    return $.ajax({
                        url: self.DepName() + "/getVeridataToken",
                        type: 'GET',
                        timeout: sessionStorage.getItem("timeInetrval"),
                        context: self,
                        error: function (xhr, textStatus, errorThrown) {
                            if (textStatus === 'timeout' || textStatus === 'error') {
                                console.error("❌ Token request failed:", textStatus, errorThrown);
                            }
                        }
                    });
                }

                self.addConnection = () => {
                    const valid = self._checkValidationGroup();
                    if (!valid) {
                        console.error("❌ Validation failed");
                        return;
                    }

                    self.cancelAddConnectionListener();

                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();
                    const name = self.connection_name();
                    const description = self.connection_description();
                    const host = self.connection_host();
                    const port = self.port();
                    const dbType = self.dbname();
                    const ssl = false;
                    const userName = "admin";
                    const password = "admin123";

                    self.getVeridataToken()
                    .then(function (data) {
                        var token = data.token || data;
                        
                        return $.ajax({
                            url: self.DepName() + "/addVeridataConnection",
                            type: 'POST',
                            data: JSON.stringify({
                                name: name,
                                description: description,
                                host: host,
                                port: port,
                                dbType: dbType,
                                ssl: ssl,
                                userName: userName,
                                password: password,
                                token: token
                            }),
                            contentType: "application/json", 
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval"),
                            context: self
                        });
                    })
                    .then(function (response) {
                        let popup = document.getElementById('popup2');
                        if (popup) popup.close();

                        if (self.getConnections) {
                            self.getConnections();
                        }
                    })
                    .catch(function (err) {
                        console.error("❌ Failed to create connection:", err);
                        let popup = document.getElementById('popup2');
                        if (popup) popup.close();
                    });
                };


                self._checkValidationGroup = () => {
                    const agentValidator = document.getElementById('AgentAddValidator');
                    if (agentValidator.valid === 'valid') {
                        return true;
                    }
                    else {
                        agentValidator.showMessages();
                        agentValidator.focusOn('@firstInvalidShown');
                        return false;
                    }
                }
                
                self.getConnections = ()=>{
                    self.getVeridataToken()
                    .then(function (data) {
                        var token = data.token || data;   
                        return $.ajax({
                            url: self.DepName() + "/getVeridataConnections",
                            type: 'POST',
                            data: JSON.stringify({
                                token: token
                            }),
                            contentType: 'application/json', 
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval"),
                            context: self
                        });
                    })
                    .then(function (connections) {
                        const formattedConnections = connections.map(conn => {
                            return {
                                ...conn,
                                createdOn: conn.createdOn ? new Date(conn.createdOn).toLocaleString() : null,
                                updatedOn: conn.updatedOn ? new Date(conn.updatedOn).toLocaleString() : null
                            };
                        });                                        
                        self.connections(formattedConnections)
                    })
                    .catch(function (err) {
                        console.error("❌ Error in flow:", err);
                    });
                }

                self.connections = ko.observableArray([]);
                self.connectionDataProvider = new ArrayDataProvider(self.connections, {
                    keyAttributes: 'id'
                });

                self.deleteConnectionId = ko.observable();
                self.deleteConnection = (id)=>{
                    self.deleteConnectionId(id)    
                    let popup = document.getElementById('deleteConfirmation');
                    if (popup) popup.open();
                }

                self.cancelDeleteConfirmation = ()=>{
                    let popup = document.getElementById('deleteConfirmation');
                    if (popup) popup.close();
                }

                self.removeConnection = ()=>{
                    self.cancelDeleteConfirmation();
                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();

                    self.getVeridataToken()
                    .then(function (data) {
                        var token = data.token || data;     
                        return $.ajax({
                            url: self.DepName() + "/deleteVeridataConnection",
                            type: "POST",
                            contentType: "application/json",
                            data: JSON.stringify({
                                id: self.deleteConnectionId(),
                                token: token
                            })
                        });
                    })
                    .then(function (data) {
                        let popup = document.getElementById('popup2');
                        if (popup) popup.close();
                        self.getConnections();
                    })
                    .catch(function (err) {
                        console.error("❌ Failed to fetch connection:", err);
                        let popup = document.getElementById('popup2');
                        if (popup) popup.close();
                    });
                }

                self.editConnection = (id)=>{
                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();
                    self.getVeridataToken()
                    .then(function (data) {
                        var token = data.token || data;     
                        return $.ajax({
                            url: self.DepName() + "/getVeridataConnectionWithId",
                            type: "POST",
                            contentType: "application/json",
                            data: JSON.stringify({
                                id: id,
                                token: token
                            })
                        });
                    })
                    .then(function (data) {
                        let popup = document.getElementById('popup2');
                        if (popup) popup.close();
                    })
                    .catch(function (err) {
                        console.error("❌ Failed to fetch connection:", err);
                        let popup = document.getElementById('popup2');
                        if (popup) popup.close();
                    });
                }

                self.connected = function () { 
                    if (sessionStorage.getItem("userName")==null) {
                        oj.Router.rootInstance.go('signin');
                    }
                    else{
                        app.onAppSuccess();    
                        self.getConnections();
                    }
                };
            }
        }
        return AgentConnectionModel;
    }
);
