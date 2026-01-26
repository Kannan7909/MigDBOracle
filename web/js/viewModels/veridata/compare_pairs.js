define(['ojs/ojcore', 'knockout', 'jquery','appController','ojs/ojarraydataprovider', 'ojs/ojknockout',    
    "ojs/ojbutton", "ojs/ojmenu", "ojs/ojoption", "ojs/ojpopup", "ojs/ojformlayout",
    "ojs/ojselectsingle", "ojs/ojinputtext",  "ojs/ojinputnumber", 'ojs/ojvalidationgroup', "ojs/ojprogress-circle",
    "ojs/ojtable"
    ],
    function (oj, ko, $,app, ArrayDataProvider) {
        class AgentComparePairsModel {
            constructor(args) {
                var self = this;
                self.DepName = args.DepName;

                self.group_name = ko.observable();
                self.group_description = ko.observable();
                self.sourceConnectionId = ko.observable();
                self.targetConnectionId = ko.observable();
                self.port = ko.observable();
                self.connection_host = ko.observable();
                self.agentValid = ko.observable();
                self.logs = ko.observable("");
                self.token = ko.observable(null);

                self.eatNonNumbers = (event) => {
                    let charCode = event.which ? event.which : event.keyCode;
                    let char = String.fromCharCode(charCode);
                    let replacedValue = char.replace(/[^0-9]/g, '');
                    if (char !== replacedValue) {
                        event.preventDefault();
                    }
                };

                self.openAddConnectionListener = ()=> {
                    self.getConnections()
                    let popup = document.getElementById('popup1');
                    popup.open('#btnGo');
                }

                self.cancelAddGroupListener = () => {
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

                self.initToken = () => {
                    if (self.token()) {
                        return Promise.resolve(self.token());
                    }

                    return self.getVeridataToken().then(function (data) {
                        const token = data.token || data;
                        self.token(token); 
                        return token;
                    });
                };


                self.addGroups = () => {
                    const valid = self._checkValidationGroup();
                    if (!valid) {
                        console.error("❌ Validation failed");
                        return;
                    }

                    self.cancelAddGroupListener();

                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();
                    const name = self.group_name();
                    const description = self.group_description();

                    self.initToken()
                    .then(function (token) {
                        return $.ajax({
                            url: self.DepName() + "/addVeridataGroups",
                            type: 'POST',
                            data: JSON.stringify({
                                name: name,
                                description: description,
                                sourceConnectionId: self.sourceConnectionId(),
                                targetConnectionId: self.targetConnectionId(),
                                token: token
                            }),
                            contentType: "application/json", 
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval"),
                            context: self
                        });
                    })
                    .then(function (response) {
                        console.log("✅ Connection created successfully:", response);

                        let popup = document.getElementById('popup2');
                        if (popup) popup.close();

                        if (self.getGroups) {
                            self.getGroups();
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
                
                self.connectionsArray = ko.observableArray();
                self.getConnections = ()=>{
                    self.initToken()
                    .then(function (token) {   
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
                                label: conn.name,
                                value: conn.id
                            };
                        });        
                        console.log(formattedConnections);                                                        
                        self.connectionsArray(formattedConnections)
                    })
                    .catch(function (err) {
                        console.error("❌ Error in flow:", err);
                    });
                }

                self.connectionsDp = new ArrayDataProvider(self.connectionsArray, {
                    keyAttributes: 'value'
                });

                self.groups = ko.observableArray([]);
                self.getGroups = ()=>{
                    self.initToken()
                    .then(function (token) {    
                        console.log(token);                        
                        return $.ajax({
                            url: self.DepName() + "/getVeridataGroups",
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
                    .then(function (groups) {
                        const formattedGroups = groups.map(group => {
                            return {
                                ...group,
                                createdOn: group.createdOn ? new Date(group.createdOn).toLocaleString() : null,
                                updatedOn: group.updatedOn ? new Date(group.updatedOn).toLocaleString() : null,

                                sourceConnectionId: group.sourceConnection?.id || null,
                                sourceConnectionName: group.sourceConnection?.name || null,

                                targetConnectionId: group.targetConnection?.id || null,
                                targetConnectionName: group.targetConnection?.name || null
                            };
                        });   
                        console.log(formattedGroups);
                                                                                  
                        self.groups(formattedGroups)
                    })
                    .catch(function (err) {
                        console.error("❌ Error in flow:", err);
                    });
                }
                
                self.groupsDataProvider = new ArrayDataProvider(self.groups, {
                    keyAttributes: 'id'
                });

                self.deleteGroupId = ko.observable();
                self.deleteGroup = (id)=>{
                    self.deleteGroupId(id)
                    let popup = document.getElementById('deleteConfirmation');
                    if (popup) popup.open();
                }

                self.cancelDeleteConfirmation = ()=>{
                    let popup = document.getElementById('deleteConfirmation');
                    if (popup) popup.close();
                }

                self.removeGroup = ()=>{
                    self.cancelDeleteConfirmation();
                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();

                    self.initToken()
                    .then(function (data) {
                        var token = data.token || data;     
                        return $.ajax({
                            url: self.DepName() + "/deleteVeridataGroup",
                            type: "POST",
                            contentType: "application/json",
                            data: JSON.stringify({
                                id: self.deleteGroupId(),
                                token: token
                            })
                        });
                    })
                    .then(function (data) {
                        let popup = document.getElementById('popup2');
                        if (popup) popup.close();
                        self.getGroups();
                    })
                    .catch(function (err) {
                        console.error("❌ Failed to fetch group:", err);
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
                        console.log(token);
                        console.log(id);                        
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
                        console.log("✅ Connection details:", data);
                        console.log("✏️ Edit connection with ID:", id);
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
                        // self.getGroups();
                    }
                };
            }
        }
        return AgentComparePairsModel;
    }
);
